import { NestFactory } from '@nestjs/core';
import { DataSource, ILike } from 'typeorm';
import { AppModule } from '../../app.module';
import { Permission } from './entities/permission.entity';
import { Role } from './entities/role.entity';
import { RolePermission } from './entities/role-permission.entity';
import { User } from './entities/user.entity';
import { UserRole } from './entities/user-role.entity';
import {
  requiredPermissions,
  superAdminOnlyPermissions,
} from './required-permissions';
import { SUPER_ADMIN_ROLE } from '../admin/admin-roles';

async function seedRbac() {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const dataSource = app.get(DataSource);
    const adminUsername = process.env.ADMIN_USERNAME?.trim();
    const superAdminUsername = process.env.SUPER_ADMIN_USERNAME?.trim();

    await dataSource.transaction(async (manager) => {
      const permissions = manager.getRepository(Permission);
      const roles = manager.getRepository(Role);
      const rolePermissions = manager.getRepository(RolePermission);
      const users = manager.getRepository(User);
      const userRoles = manager.getRepository(UserRole);

      let administratorRole = await roles.findOneBy({
        title: ILike('Administrator'),
      });
      if (!administratorRole) {
        administratorRole = await roles.save(
          roles.create({ title: 'Administrator' }),
        );
      }

      let superAdminRole = await roles.findOneBy({
        title: ILike(SUPER_ADMIN_ROLE),
      });
      if (!superAdminRole) {
        superAdminRole = await roles.save(
          roles.create({
            title: SUPER_ADMIN_ROLE,
            description: 'Complete system-level access',
          }),
        );
      }

      const ensurePermission = async (resource: string, action: string) => {
        let permission = await permissions.findOneBy({
          resource: ILike(resource),
          action: ILike(action),
        });
        if (!permission) {
          permission = await permissions.save(
            permissions.create({ resource, action }),
          );
        }
        return permission;
      };
      const ensureAssigned = async (roleId: number, permissionId: number) => {
        const exists = await rolePermissions.existsBy({ roleId, permissionId });
        if (!exists) {
          await rolePermissions.save(rolePermissions.create({ roleId, permissionId }));
        }
      };
      // Super Admins pass every check anyway; storing the full set keeps the
      // role's permission list honest when viewed in the admin panel.
      for (const [resource, action] of [
        ...requiredPermissions,
        ...superAdminOnlyPermissions,
      ]) {
        const permission = await ensurePermission(resource, action);
        await ensureAssigned(superAdminRole.id, permission.id);
      }

      for (const [resource, action] of requiredPermissions) {
        let permission = await permissions.findOneBy({
          resource: ILike(resource),
          action: ILike(action),
        });
        if (!permission) {
          permission = await permissions.save(
            permissions.create({ resource, action }),
          );
        }

        const alreadyAssigned = await rolePermissions.existsBy({
          roleId: administratorRole.id,
          permissionId: permission.id,
        });
        if (!alreadyAssigned) {
          await rolePermissions.save(
            rolePermissions.create({
              roleId: administratorRole.id,
              permissionId: permission.id,
            }),
          );
        }
      }

      const assignRoleTo = async (username: string, roleId: number, label: string) => {
        const matchingUsers = await users.findBy({ username: ILike(username) });
        if (matchingUsers.length !== 1) {
          throw new Error(`${label} must match exactly one existing user.`);
        }
        const [user] = matchingUsers;
        const exists = await userRoles.existsBy({ userId: user.id, roleId });
        if (!exists) {
          await userRoles.save(userRoles.create({ userId: user.id, roleId }));
        }
      };
      if (superAdminUsername) {
        await assignRoleTo(superAdminUsername, superAdminRole.id, 'SUPER_ADMIN_USERNAME');
      }

      if (adminUsername) {
        const matchingUsers = await users.findBy({
          username: ILike(adminUsername),
        });
        if (matchingUsers.length === 0) {
          throw new Error('ADMIN_USERNAME must match an existing user.');
        }
        if (matchingUsers.length > 1) {
          throw new Error('ADMIN_USERNAME matches more than one user.');
        }
        const [user] = matchingUsers;

        const alreadyAssigned = await userRoles.existsBy({
          userId: user.id,
          roleId: administratorRole.id,
        });
        if (!alreadyAssigned) {
          await userRoles.save(
            userRoles.create({
              userId: user.id,
              roleId: administratorRole.id,
            }),
          );
        }
      }
    });

    console.info('RBAC permissions, Administrator and Super Admin roles are ready.');
    if (superAdminUsername) {
      console.info('Super Admin role assigned to the requested existing user.');
    }
    if (adminUsername) {
      console.info(
        'Administrator role assigned to the requested existing user.',
      );
    }
  } finally {
    await app.close();
  }
}

seedRbac().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
