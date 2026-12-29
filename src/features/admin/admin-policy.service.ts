import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Role } from '../auth/entities/role.entity';
import { RolePermission } from '../auth/entities/role-permission.entity';
import { UserRole } from '../auth/entities/user-role.entity';
import { UserStatus } from '../../core/database/enums';
import {
  isStaffPermission,
  superAdminOnlyPermissions,
} from '../auth/required-permissions';
import { AccessService, UserAccess } from './access.service';
import {
  isAdministratorRoleTitle,
  isSuperAdminRoleTitle,
} from './admin-roles';

export const MANAGE_ADMINS_PERMISSION = 'admin:manage';

const SUPER_ADMIN_ONLY = new Set<string>(
  superAdminOnlyPermissions.map(([resource, action]) => `${resource}:${action}`),
);

export interface AccountKind {
  isAdministrator: boolean;
  isSuperAdmin: boolean;
}

/**
 * Server-side rules that stop privilege escalation. Every write path in the
 * admin panel and the legacy user/role/permission endpoints goes through here.
 */
@Injectable()
export class AdminPolicyService {
  constructor(private readonly access: AccessService) {}

  getActorAccess(actorId: number): Promise<UserAccess> {
    return this.access.getAccess(actorId);
  }

  async getAccountKind(
    userId: number,
    manager?: EntityManager,
  ): Promise<AccountKind> {
    const repository = (manager ?? UserRole.getRepository().manager).getRepository(UserRole);
    const userRoles = await repository.find({
      where: { userId },
      relations: { role: true },
    });
    return {
      isAdministrator: userRoles.some(({ role }) =>
        isAdministratorRoleTitle(role.title),
      ),
      isSuperAdmin: userRoles.some(({ role }) =>
        isSuperAdminRoleTitle(role.title),
      ),
    };
  }

  /** May the actor edit, suspend, delete or re-role this account? */
  async assertCanManageAccount(
    actorId: number,
    targetId: number,
    options: { allowSelf?: boolean; manager?: EntityManager } = {},
  ): Promise<AccountKind> {
    if (actorId === targetId && !options.allowSelf) {
      throw new ForbiddenException(
        'You cannot perform this action on your own account.',
      );
    }
    const [actor, target] = await Promise.all([
      this.access.getAccess(actorId),
      this.getAccountKind(targetId, options.manager),
    ]);
    if (actorId === targetId) return target;
    if (target.isSuperAdmin && !actor.isSuperAdmin) {
      throw new ForbiddenException(
        'Only a Super Admin can manage Super Admin accounts.',
      );
    }
    if (
      target.isAdministrator &&
      !this.access.hasPermission(actor, MANAGE_ADMINS_PERMISSION)
    ) {
      throw new ForbiddenException(
        'You do not have permission to manage administrator accounts.',
      );
    }
    if (!actor.isSuperAdmin) {
      // Whoever sets a password can sign in, so the account must not hold more.
      const held = await this.access.getAccess(targetId);
      if (!this.holdsAll(actor, held.permissions)) {
        throw new ForbiddenException(
          'You cannot manage an account that has more permissions than you.',
        );
      }
    }
    return target;
  }

  /** May the actor give or take away these roles? */
  async assertCanChangeRoles(actorId: number, roles: Role[]): Promise<void> {
    const actor = await this.access.getAccess(actorId);
    for (const role of roles) {
      if (isSuperAdminRoleTitle(role.title) && !actor.isSuperAdmin) {
        throw new ForbiddenException(
          'Only a Super Admin can assign or remove the Super Admin role.',
        );
      }
      if (
        isAdministratorRoleTitle(role.title) &&
        !this.access.hasPermission(actor, MANAGE_ADMINS_PERMISSION)
      ) {
        throw new ForbiddenException(
          'You do not have permission to assign administrator roles.',
        );
      }
    }
    if (actor.isSuperAdmin || roles.length === 0) return;

    const granted = await RolePermission.find({
      where: { roleId: In(roles.map(({ id }) => id)) },
      relations: { permission: true },
    });
    const keys = granted.map(({ permission }) => `${permission.resource}:${permission.action}`);
    if (!this.holdsAll(actor, keys)) {
      throw new ForbiddenException(
        'You cannot assign or remove a role that has more permissions than you.',
      );
    }
  }

  /** Learner permissions don't count: staff may manage learners without having them. */
  private holdsAll(actor: UserAccess, permissions: Iterable<string>): boolean {
    return [...permissions].every(
      (key) => actor.permissions.has(key) || !isStaffPermission(key),
    );
  }

  /** Nobody may hand out a permission they do not hold themselves. */
  async assertCanGrantPermission(actorId: number, permission: string) {
    const actor = await this.access.getAccess(actorId);
    if (actor.isSuperAdmin) return;
    if (SUPER_ADMIN_ONLY.has(permission)) {
      throw new ForbiddenException(
        'Only a Super Admin can grant system-level permissions.',
      );
    }
    if (!actor.permissions.has(permission)) {
      throw new ForbiddenException(
        'You cannot grant a permission that you do not have.',
      );
    }
  }

  async assertSuperAdmin(actorId: number, message: string) {
    const actor = await this.access.getAccess(actorId);
    if (!actor.isSuperAdmin) throw new ForbiddenException(message);
  }

  /** Role definitions: the Super Admin role itself is fixed. */
  async assertCanModifyRole(
    actorId: number,
    role: Role,
    change: 'update' | 'delete' | 'permissions',
  ) {
    if (isSuperAdminRoleTitle(role.title)) {
      if (change !== 'permissions') {
        throw new ForbiddenException(
          'The Super Admin role cannot be renamed or deleted.',
        );
      }
      await this.assertSuperAdmin(
        actorId,
        'Only a Super Admin can change the Super Admin role.',
      );
    }
    if (isAdministratorRoleTitle(role.title)) {
      const actor = await this.access.getAccess(actorId);
      if (!this.access.hasPermission(actor, MANAGE_ADMINS_PERMISSION)) {
        throw new ForbiddenException(
          'You do not have permission to change administrator roles.',
        );
      }
    }
  }

  /**
   * Keeps at least one active Super Admin so the system can't be locked out.
   * Call before removing the role, deleting, or deactivating a Super Admin.
   */
  async assertNotLastActiveSuperAdmin(
    userId: number,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = (manager ?? UserRole.getRepository().manager).getRepository(UserRole);
    const others = await repository
      .createQueryBuilder('userRole')
      .innerJoin('userRole.role', 'role')
      .innerJoin('userRole.user', 'user')
      .where('LOWER(role.title) = LOWER(:title)', { title: 'Super Admin' })
      .andWhere('user.status = :status', { status: UserStatus.active })
      .andWhere('userRole.userId <> :userId', { userId })
      .getCount();
    if (others === 0) {
      throw new BadRequestException(
        'At least one active Super Admin must remain.',
      );
    }
  }
}
