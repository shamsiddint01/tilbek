import { Injectable } from '@nestjs/common';
import { Cache } from '@nestjs/cache-manager';
import { Permission } from '../auth/entities/permission.entity';
import { UserPermission } from '../auth/entities/user-permission.entity';
import { UserRole } from '../auth/entities/user-role.entity';
import { User } from '../auth/entities/user.entity';
import { UserStatus } from '../../core/database/enums';
import { ALL_PERMISSIONS, isSuperAdminRoleTitle } from './admin-roles';

/** What a sign-in token holds. `at` is when it was made, in milliseconds. */
export interface SessionToken {
  id: number;
  at?: number;
  iat?: number;
}

export interface UserAccess {
  permissions: Set<string>;
  isSuperAdmin: boolean;
}

/**
 * Single place that computes what a user may do. Used by the authorization
 * guard, the sign-in response and the admin policy, so the rules never drift.
 */
@Injectable()
export class AccessService {
  constructor(private readonly cache: Cache) {}

  static signedOutKey(userId: number) {
    return `signed-out:${userId}`;
  }

  static permissionsKey(userId: number) {
    return `permissions:${userId}`;
  }

  static statusKey(userId: number) {
    return `status:${userId}`;
  }

  async getAccess(userId: number): Promise<UserAccess> {
    const cached = await this.cache.get<Set<string>>(
      AccessService.permissionsKey(userId),
    );
    const permissions = cached ?? (await this.loadPermissions(userId));
    if (!cached) {
      await this.cache.set(AccessService.permissionsKey(userId), permissions);
    }
    return { permissions, isSuperAdmin: permissions.has(ALL_PERMISSIONS) };
  }

  hasPermission(access: UserAccess, permission: string): boolean {
    return access.isSuperAdmin || access.permissions.has(permission);
  }

  /** Returns the user's status, or null when the account no longer exists. */
  async getStatus(userId: number): Promise<UserStatus | null> {
    const cached = await this.cache.get<UserStatus | 'missing'>(
      AccessService.statusKey(userId),
    );
    if (cached) return cached === 'missing' ? null : cached;

    const user = await User.findOne({
      where: { id: userId },
      select: { id: true, status: true },
    });
    const status = user?.status ?? null;
    await this.cache.set(AccessService.statusKey(userId), status ?? 'missing');
    return status;
  }

  /** Whether the account was signed out everywhere after this sign-in. */
  async isSignedOut(token: SessionToken): Promise<boolean> {
    const key = AccessService.signedOutKey(token.id);
    let signedOutAt = await this.cache.get<number>(key);
    if (signedOutAt === undefined || signedOutAt === null) {
      const user = await User.findOne({
        where: { id: token.id },
        select: { id: true, signedOutAt: true },
      });
      signedOutAt = user?.signedOutAt?.getTime() ?? 0;
      await this.cache.set(key, signedOutAt);
    }
    if (signedOutAt === 0) return false;
    // Tokens from before this rule only know the second they were made in.
    return (token.at ?? (token.iat ?? 0) * 1000) < signedOutAt;
  }

  /** Permission keys the user effectively has, expanded for Super Admins. */
  async listEffectivePermissions(userId: number): Promise<string[]> {
    const access = await this.getAccess(userId);
    if (!access.isSuperAdmin) return [...access.permissions].sort();
    const all = await Permission.find();
    return [
      ALL_PERMISSIONS,
      ...new Set(all.map((p) => `${p.resource}:${p.action}`)),
    ].sort();
  }

  async invalidate(userId: number): Promise<void> {
    await Promise.all([
      this.cache.del(AccessService.permissionsKey(userId)),
      this.cache.del(AccessService.statusKey(userId)),
      this.cache.del(AccessService.signedOutKey(userId)),
    ]);
  }

  async invalidateMany(userIds: Iterable<number>): Promise<void> {
    await Promise.all([...new Set(userIds)].map((id) => this.invalidate(id)));
  }

  private async loadPermissions(userId: number): Promise<Set<string>> {
    const userRoles = await UserRole.find({
      where: { userId },
      relations: { role: true },
    });
    if (userRoles.some(({ role }) => isSuperAdminRoleTitle(role.title))) {
      return new Set([ALL_PERMISSIONS]);
    }

    const rolePermissions = await Permission.find({
      where: { roles: { role: { users: { userId } } } },
    });
    const permissions = new Set(
      rolePermissions.map((x) => `${x.resource}:${x.action}`),
    );
    const overrides = await UserPermission.find({
      where: { userId },
      relations: { permission: true },
    });
    for (const override of overrides) {
      const key = `${override.permission.resource}:${override.permission.action}`;
      if (override.isAllowed) permissions.add(key);
      else permissions.delete(key);
    }
    return permissions;
  }
}
