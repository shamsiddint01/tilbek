import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Brackets, DataSource, EntityManager, In } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { Role } from '../auth/entities/role.entity';
import { UserRole } from '../auth/entities/user-role.entity';
import { UserPermission } from '../auth/entities/user-permission.entity';
import { UserWordProgress } from '../learning/entities/user-word-progress.entity';
import { WordListCategory } from '../learning/entities/word-list-category.entity';
import { hashPassword } from '../auth/user/password';
import { handleDatabaseError } from '../../core/database/database-error';
import { UserStatus } from '../../core/database/enums';
import { AccessService } from './access.service';
import { AdminPolicyService } from './admin-policy.service';
import { AuditLogService } from './audit-log.service';
import { AuditAction } from './audit-actions';
import type { AuditActionName } from './audit-actions';
import { SettingsService } from './settings.service';
import { RequestContext, requireActorId } from './request-context';
import {
  isAdministratorRoleTitle,
  isSuperAdminRoleTitle,
} from './admin-roles';
import {
  AdminUserCreateDto,
  AdminUserListQueryDto,
  AdminUserUpdateDto,
  RegisterDto,
} from './dtos/admin-user.dto';

export interface RoleSummary {
  id: number;
  title: string;
}

export interface AdminUserView {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  profileImage: string | null;
  gender: string;
  birthDate: string;
  phoneNumber: string;
  status: UserStatus;
  statusReason: string | null;
  statusChangedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  roles: RoleSummary[];
  isAdministrator: boolean;
  isSuperAdmin: boolean;
}

const PROFILE_FIELDS = [
  'firstName',
  'lastName',
  'username',
  'profileImage',
  'gender',
  'birthDate',
  'phoneNumber',
] as const;

/**
 * Shared user-management logic for the admin panel and the legacy
 * `/v1/users/*` endpoints, so both enforce the same rules and audit trail.
 */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: AccessService,
    private readonly policy: AdminPolicyService,
    private readonly audit: AuditLogService,
    private readonly settings: SettingsService,
  ) {}

  toView(user: User): AdminUserView {
    const roles = (user.roles ?? [])
      .filter((userRole) => userRole.role)
      .map(({ role }) => ({ id: role.id, title: role.title }))
      .sort((a, b) => a.title.localeCompare(b.title));
    return {
      id: user.id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImage: user.profileImage,
      gender: user.gender,
      birthDate: user.birthDate,
      phoneNumber: user.phoneNumber,
      status: user.status,
      statusReason: user.statusReason,
      statusChangedAt: user.statusChangedAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      roles,
      isAdministrator: roles.some((role) => isAdministratorRoleTitle(role.title)),
      isSuperAdmin: roles.some((role) => isSuperAdminRoleTitle(role.title)),
    };
  }

  async list(query: AdminUserListQueryDto, options: { administratorsOnly?: boolean } = {}) {
    const page = query.page ?? 1;
    const pageSize =
      query.pageSize ?? (await this.settings.get('platform')).defaultPageSize;
    const order = (query.order ?? 'desc').toUpperCase() as 'ASC' | 'DESC';

    const ids = User.createQueryBuilder('user').select('user.id', 'id');
    if (query.search) {
      const term = `%${query.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      ids.andWhere(
        new Brackets((where) => {
          where
            .where('user.username ILIKE :term', { term })
            .orWhere('user.firstName ILIKE :term', { term })
            .orWhere('user.lastName ILIKE :term', { term })
            .orWhere("(user.firstName || ' ' || user.lastName) ILIKE :term", { term })
            .orWhere('user.phoneNumber ILIKE :term', { term });
        }),
      );
    }
    if (query.status) {
      ids.andWhere('user.status = :status', { status: query.status });
    }
    if (query.roleId) {
      ids.andWhere(
        'EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = user.id AND ur.role_id = :roleId)',
        { roleId: query.roleId },
      );
    }
    if (options.administratorsOnly) {
      ids.andWhere(
        `EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
          WHERE ur.user_id = user.id AND LOWER(r.title) IN ('super admin', 'administrator'))`,
      );
    }

    const total = await ids.clone().getCount();
    const sortColumn = {
      createdAt: 'user.createdAt',
      username: 'user.username',
      lastLoginAt: 'user.lastLoginAt',
      name: 'user.firstName',
    }[query.sort ?? 'createdAt'];
    const pageIds = await ids
      .orderBy(sortColumn, order, order === 'DESC' ? 'NULLS LAST' : 'NULLS FIRST')
      .addOrderBy('user.id', order)
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .getRawMany<{ id: number }>();

    const users =
      pageIds.length === 0
        ? []
        : await User.find({
            where: { id: In(pageIds.map((row) => row.id)) },
            relations: { roles: { role: true } },
          });
    const byId = new Map(users.map((user) => [user.id, user]));
    const items = pageIds
      .map((row) => byId.get(row.id))
      .filter((user): user is User => Boolean(user))
      .map((user) => this.toView(user));

    return { items, total, page, pageSize };
  }

  async findView(id: number): Promise<AdminUserView> {
    const user = await User.findOne({
      where: { id },
      relations: { roles: { role: true } },
    });
    if (!user) throw new NotFoundException('User with given id does not exist.');
    return this.toView(user);
  }

  async detail(id: number) {
    const user = await this.findView(id);
    const [overrides, progressCount, listCategoryCount, activity, permissions] =
      await Promise.all([
        UserPermission.find({ where: { userId: id }, relations: { permission: true } }),
        UserWordProgress.countBy({ userId: id }),
        WordListCategory.countBy({ userId: id }),
        this.audit.listForUser(id, 25),
        this.access.listEffectivePermissions(id),
      ]);
    return {
      user,
      permissionOverrides: overrides.map((override) => ({
        permissionId: override.permissionId,
        key: `${override.permission.resource}:${override.permission.action}`,
        isAllowed: override.isAllowed,
      })),
      effectivePermissions: permissions,
      stats: { wordsInProgress: progressCount, wordListCategories: listCategoryCount },
      recentActivity: activity,
    };
  }

  async create(payload: AdminUserCreateDto, context: RequestContext) {
    const actorId = requireActorId(context);
    const roleIds = payload.roleIds ?? [];
    const roles = await this.loadRoles(roleIds);
    await this.policy.assertCanChangeRoles(actorId, roles);
    await this.assertPasswordPolicy(payload.password);

    const status = payload.status ?? UserStatus.active;
    const user = await this.dataSource.transaction(async (manager) => {
      await this.assertUsernameFree(payload.username, null, manager);
      const created = manager.getRepository(User).create({
        firstName: payload.firstName,
        lastName: payload.lastName,
        username: payload.username,
        profileImage: payload.profileImage ?? null,
        gender: payload.gender,
        birthDate: payload.birthDate,
        password: await hashPassword(payload.password),
        phoneNumber: payload.phoneNumber,
        status,
        statusChangedAt: status === UserStatus.active ? null : new Date(),
      });
      const saved = await this.save(manager, created);
      if (roles.length > 0) {
        await manager
          .getRepository(UserRole)
          .insert(roles.map((role) => ({ userId: saved.id, roleId: role.id })));
      }
      return saved;
    });

    await this.audit.record({
      action: AuditAction.userCreate,
      context,
      targetType: 'user',
      targetId: user.id,
      targetLabel: user.username,
      metadata: { roles: roles.map((role) => role.title), status },
    });
    return this.findView(user.id);
  }

  /** Public self-registration, governed by the registration settings. */
  async register(payload: RegisterDto, context: RequestContext) {
    const registration = await this.settings.get('registration');
    if (!registration.enabled) {
      throw new ForbiddenException('Registration is currently closed.');
    }
    if ((await this.settings.get('platform')).maintenanceMode) {
      throw new ForbiddenException('The platform is under maintenance.');
    }
    await this.assertPasswordPolicy(payload.password);
    const role = registration.defaultRoleId
      ? await Role.findOneBy({ id: registration.defaultRoleId })
      : null;
    if (role && isAdministratorRoleTitle(role.title)) {
      throw new BadRequestException('Registration is misconfigured.');
    }

    const status = registration.requireApproval
      ? UserStatus.inactive
      : UserStatus.active;
    const user = await this.dataSource.transaction(async (manager) => {
      await this.assertUsernameFree(payload.username, null, manager);
      const saved = await this.save(
        manager,
        manager.getRepository(User).create({
          ...payload,
          profileImage: null,
          password: await hashPassword(payload.password),
          status,
          statusReason: registration.requireApproval ? 'Awaiting approval' : null,
          statusChangedAt: registration.requireApproval ? new Date() : null,
        }),
      );
      if (role) {
        await manager.getRepository(UserRole).insert({ userId: saved.id, roleId: role.id });
      }
      return saved;
    });

    await this.audit.record({
      action: AuditAction.register,
      context: { ...context, actorId: user.id },
      actorUsername: user.username,
      targetType: 'user',
      targetId: user.id,
      targetLabel: user.username,
      metadata: { status, role: role?.title ?? null },
    });
    return {
      id: user.id,
      username: user.username,
      status,
      requiresApproval: registration.requireApproval,
    };
  }

  async update(id: number, payload: AdminUserUpdateDto, context: RequestContext) {
    const actorId = requireActorId(context);
    await this.policy.assertCanManageAccount(actorId, id, { allowSelf: true });
    const user = await User.findOneBy({ id });
    if (!user) throw new NotFoundException('User with given id does not exist.');

    if (payload.username && payload.username.toLowerCase() !== user.username.toLowerCase()) {
      await this.assertUsernameFree(payload.username, id);
    }
    if (payload.password) await this.assertPasswordPolicy(payload.password);

    const changed: string[] = [];
    for (const field of PROFILE_FIELDS) {
      const value = payload[field];
      if (value !== undefined && value !== user[field]) {
        (user as unknown as Record<string, unknown>)[field] = value;
        changed.push(field);
      }
    }
    if (payload.password) {
      user.password = await hashPassword(payload.password);
      // Whoever knew the old password must not stay signed in.
      user.signedOutAt = new Date();
      changed.push('password');
    }
    if (changed.length === 0) return this.findView(id);

    await this.save(this.dataSource.manager, user);
    if (payload.password) await this.access.invalidate(id);
    await this.audit.record({
      action: AuditAction.userUpdate,
      context,
      targetType: 'user',
      targetId: id,
      targetLabel: user.username,
      // Field names only: values (and never the password) stay out of the log.
      metadata: { changedFields: changed },
    });
    return this.findView(id);
  }

  async setStatus(
    id: number,
    status: UserStatus,
    reason: string | undefined,
    context: RequestContext,
  ) {
    const actorId = requireActorId(context);
    const target = await this.policy.assertCanManageAccount(actorId, id);
    const user = await User.findOneBy({ id });
    if (!user) throw new NotFoundException('User with given id does not exist.');
    if (user.status === status) return this.findView(id);
    if (target.isSuperAdmin && status !== UserStatus.active) {
      await this.policy.assertNotLastActiveSuperAdmin(id);
    }

    const previous = user.status;
    user.status = status;
    user.statusReason = status === UserStatus.active ? null : reason || null;
    user.statusChangedAt = new Date();
    await User.save(user);
    await this.access.invalidate(id);

    await this.audit.record({
      action: AuditAction.userStatusChange,
      context,
      targetType: 'user',
      targetId: id,
      targetLabel: user.username,
      metadata: { from: previous, to: status, reason: reason || null },
    });
    return this.findView(id);
  }

  /** Ends every open session of the account, on all devices. */
  async signOutEverywhere(id: number, context: RequestContext) {
    const user = await this.findManaged(id, context);
    await User.update({ id }, { signedOutAt: new Date() });
    await this.access.invalidate(id);
    await this.recordOnUser(AuditAction.userSignOut, user, context);
  }

  /** Lets a person try to sign in again before the lockout time is over. */
  async unlock(id: number, context: RequestContext) {
    const user = await this.findManaged(id, context);
    // The failures before this entry no longer count.
    await this.recordOnUser(AuditAction.userUnlock, user, context);
  }

  private async findManaged(id: number, context: RequestContext) {
    const user = await User.findOneBy({ id });
    if (!user) throw new NotFoundException('User with given id does not exist.');
    await this.policy.assertCanManageAccount(requireActorId(context), id, { allowSelf: true });
    return user;
  }

  private recordOnUser(action: AuditActionName, user: User, context: RequestContext) {
    return this.audit.record({
      action,
      context,
      targetType: 'user',
      targetId: user.id,
      targetLabel: user.username,
    });
  }

  /** Replaces the user's roles with exactly `roleIds`, atomically. */
  async setRoles(id: number, roleIds: number[], context: RequestContext) {
    const actorId = requireActorId(context);
    const userExists = await User.existsBy({ id });
    if (!userExists) throw new NotFoundException('User with given id does not exist.');
    await this.policy.assertCanManageAccount(actorId, id);

    const nextRoles = await this.loadRoles(roleIds);
    const result = await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(UserRole);
      const current = await repository.find({ where: { userId: id }, relations: { role: true } });
      const currentIds = new Set(current.map((userRole) => userRole.roleId));
      const nextIds = new Set(nextRoles.map((role) => role.id));
      const added = nextRoles.filter((role) => !currentIds.has(role.id));
      const removed = current.filter((ur) => !nextIds.has(ur.roleId)).map((ur) => ur.role);

      await this.policy.assertCanChangeRoles(actorId, [...added, ...removed]);
      if (removed.some((role) => isSuperAdminRoleTitle(role.title))) {
        await this.policy.assertNotLastActiveSuperAdmin(id, manager);
      }
      if (removed.length > 0) {
        await repository.delete({ userId: id, roleId: In(removed.map((role) => role.id)) });
      }
      if (added.length > 0) {
        await repository.insert(added.map((role) => ({ userId: id, roleId: role.id })));
      }
      return { added, removed };
    });

    await this.access.invalidate(id);
    const user = await this.findView(id);
    for (const role of result.added) {
      await this.audit.record({
        action: AuditAction.userRoleAssign,
        context,
        targetType: 'user',
        targetId: id,
        targetLabel: user.username,
        metadata: { roleId: role.id, role: role.title },
      });
    }
    for (const role of result.removed) {
      await this.audit.record({
        action: AuditAction.userRoleRemove,
        context,
        targetType: 'user',
        targetId: id,
        targetLabel: user.username,
        metadata: { roleId: role.id, role: role.title },
      });
    }
    return user;
  }

  async addRole(id: number, roleId: number, context: RequestContext) {
    const view = await this.findView(id);
    const role = await Role.findOneBy({ id: roleId });
    if (!role) throw new NotFoundException('Role with given id does not exist.');
    if (view.roles.some((r) => r.id === roleId)) {
      throw new ConflictException('Role is already assigned to this user.');
    }
    await this.setRoles(id, [...view.roles.map((r) => r.id), roleId], context);
    return { userId: id, roleId };
  }

  async removeRole(id: number, roleId: number, context: RequestContext) {
    const view = await this.findView(id).catch(() => null);
    if (!view || !view.roles.some((r) => r.id === roleId)) {
      throw new NotFoundException('User role assignment does not exist.');
    }
    await this.setRoles(id, view.roles.filter((r) => r.id !== roleId).map((r) => r.id), context);
  }

  async delete(id: number, context: RequestContext) {
    const actorId = requireActorId(context);
    const user = await User.findOneBy({ id });
    if (!user) throw new NotFoundException('User with given id does not exist.');
    const target = await this.policy.assertCanManageAccount(actorId, id);

    await this.dataSource.transaction(async (manager) => {
      if (target.isSuperAdmin) {
        await this.policy.assertNotLastActiveSuperAdmin(id, manager);
      }
      await manager.getRepository(User).delete({ id });
    });
    await this.access.invalidate(id);
    await this.audit.record({
      action: AuditAction.userDelete,
      context,
      targetType: 'user',
      targetId: id,
      targetLabel: user.username,
      metadata: {
        name: `${user.firstName} ${user.lastName}`,
        wasAdministrator: target.isAdministrator,
      },
    });
  }

  async assertPasswordPolicy(password: string) {
    const { minPasswordLength } = await this.settings.get('security');
    if (password.length < minPasswordLength) {
      throw new BadRequestException(
        `Password must be at least ${minPasswordLength} characters long.`,
      );
    }
  }

  private async loadRoles(roleIds: number[]): Promise<Role[]> {
    if (roleIds.length === 0) return [];
    const roles = await Role.findBy({ id: In(roleIds) });
    if (roles.length !== new Set(roleIds).size) {
      throw new NotFoundException('One or more roles do not exist.');
    }
    return roles;
  }

  private async assertUsernameFree(
    username: string,
    exceptId: number | null,
    manager: EntityManager = this.dataSource.manager,
  ) {
    const builder = manager
      .getRepository(User)
      .createQueryBuilder('user')
      .where('LOWER(user.username) = LOWER(:username)', { username });
    if (exceptId !== null) builder.andWhere('user.id <> :exceptId', { exceptId });
    if (await builder.getExists()) {
      throw new ConflictException('User with given username already exists.');
    }
  }

  private async save(manager: EntityManager, user: User): Promise<User> {
    try {
      return await manager.getRepository(User).save(user);
    } catch (error) {
      handleDatabaseError(error);
    }
  }
}
