import { NestFactory } from '@nestjs/core';
import { DataSource, EntityManager, In } from 'typeorm';
import { AppModule } from '../app.module';
import { Gender, UserStatus } from '../core/database/enums';
import { SystemSetting } from '../features/admin/entities/system-setting.entity';
import { DEFAULT_SETTINGS } from '../features/admin/dtos/settings.dto';
import { SUPER_ADMIN_ROLE } from '../features/admin/admin-roles';
import { Permission } from '../features/auth/entities/permission.entity';
import { Role } from '../features/auth/entities/role.entity';
import {
  requiredPermissions,
  superAdminOnlyPermissions,
} from '../features/auth/required-permissions';
import { User } from '../features/auth/entities/user.entity';
import { UserRole } from '../features/auth/entities/user-role.entity';
import {
  hashPassword,
  isHashedPassword,
  verifyPassword,
} from '../features/auth/user/password';
import { Dictionary } from '../features/dictionary/entities/dictionary.entity';
import { seedDictionary, seedRoles } from './starter-data';
import { applyWordContent } from './word-content';

const minAdminPasswordLength = 12;

/**
 * Makes a database ready for the public site. It runs before every start of
 * the server and only adds what is missing, so it never undoes later edits.
 */
export async function prepareOnline(
  manager: EntityManager,
  env: { SETUP_ADMIN_USERNAME?: string; SETUP_ADMIN_PASSWORD?: string },
) {
  await assertNoSampleAccounts(manager);

  const { learnerRole, superAdminRole } = await ensureRoles(manager);

  if (!(await manager.exists(Dictionary))) {
    await seedDictionary(manager);
    console.info('The dictionaries are filled.');
  }

  const hasSuperAdmin = await manager.exists(UserRole, {
    where: { roleId: superAdminRole.id, user: { status: UserStatus.active } },
  });
  if (!hasSuperAdmin) {
    const username = env.SETUP_ADMIN_USERNAME?.trim();
    const password = env.SETUP_ADMIN_PASSWORD;
    if (!username || !password || password.length < minAdminPasswordLength) {
      throw new Error(
        `There is no Super Admin yet. Set SETUP_ADMIN_USERNAME and SETUP_ADMIN_PASSWORD (at least ${minAdminPasswordLength} characters) and start again.`,
      );
    }
    const user = await manager.save(
      manager.create(User, {
        username,
        firstName: 'Super',
        lastName: 'Admin',
        profileImage: null,
        gender: Gender.male, // The column needs a value; it can be changed in the admin site.
        birthDate: '2000-01-01',
        phoneNumber: '-',
        password: await hashPassword(password),
        status: UserStatus.active,
      }),
    );
    await manager.insert(UserRole, { userId: user.id, roleId: superAdminRole.id });
    console.info('The first Super Admin account is ready.');
  }

  // New learners need the Learner role to see any words. Sign-up stays closed
  // until a Super Admin opens it in Settings.
  if (!(await manager.existsBy(SystemSetting, { key: 'registration' }))) {
    await manager.save(
      manager.create(SystemSetting, {
        key: 'registration',
        value: { ...DEFAULT_SETTINGS.registration, defaultRoleId: learnerRole.id },
        updatedBy: null,
      }),
    );
  }
}

/** Writes the roles again only when a new version brings new permissions, so changes made in the admin site stay. */
async function ensureRoles(manager: EntityManager) {
  const [learnerRole, superAdminRole, permissions] = await Promise.all([
    manager.findOneBy(Role, { title: 'Learner' }),
    manager.findOneBy(Role, { title: SUPER_ADMIN_ROLE }),
    manager.find(Permission),
  ]);
  const known = new Set(permissions.map(({ resource, action }) => `${resource}:${action}`));
  const isComplete = [...requiredPermissions, ...superAdminOnlyPermissions].every(
    ([resource, action]) => known.has(`${resource}:${action}`),
  );
  if (learnerRole && superAdminRole && isComplete) return { learnerRole, superAdminRole };
  return seedRoles(manager);
}

/** A database copied from a computer may hold the sample accounts, which anyone could guess. */
async function assertNoSampleAccounts(manager: EntityManager) {
  const users = await manager.find(User, {
    where: { username: In(['user', 'admin', 'superadmin']) },
  });
  for (const user of users) {
    const isSample = isHashedPassword(user.password)
      ? await verifyPassword('123', user.password)
      : user.password === '123';
    if (isSample) {
      throw new Error(
        `The account "${user.username}" still has the sample password. Change it or delete the account before going online.`,
      );
    }
  }
}

/** Brings new and corrected words from the code. A problem here must not keep the site offline. */
export async function updateWords(dataSource: DataSource) {
  try {
    const { added, updated, skipped } = await dataSource.transaction((manager) =>
      applyWordContent(manager),
    );
    if (added + updated > 0) {
      console.info(`Dictionary: ${added} words added, ${updated} updated.`);
    }
    if (skipped.length > 0) {
      console.info(`Dictionary, kept as it was: ${skipped.join('; ')}`);
    }
  } catch (error) {
    console.error('The words could not be updated; the next start tries again.', error);
  }
}

async function run() {
  process.env.TYPEORM_SYNCHRONIZE = 'false';
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const dataSource = app.get(DataSource);
    await dataSource.runMigrations();
    await dataSource.transaction((manager) => prepareOnline(manager, process.env));
    await updateWords(dataSource);
    console.info('The database is ready.');
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  run().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
