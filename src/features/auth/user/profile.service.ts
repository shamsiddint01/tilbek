import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { AdminUsersService } from '../../admin/admin-users.service';
import { AuditAction } from '../../admin/audit-actions';
import { AuditLogService } from '../../admin/audit-log.service';
import type { RequestContext } from '../../admin/request-context';
import { SettingsService } from '../../admin/settings.service';
import { User } from '../entities/user.entity';
import {
  ProfileDto,
  ProfilePasswordDto,
  ProfileUpdateDto,
} from './dtos/profile.dto';
import { hashPassword, isHashedPassword, verifyPassword } from './password';

const FIELDS = ['firstName', 'lastName', 'gender', 'birthDate', 'phoneNumber'] as const;

/** Lets people see and change their own account, and no one else's. */
@Injectable()
export class ProfileService {
  constructor(
    private readonly users: AdminUsersService,
    private readonly audit: AuditLogService,
    private readonly settings: SettingsService,
  ) {}

  async get(context: RequestContext): Promise<ProfileDto> {
    return this.toDto(await this.findUser(context));
  }

  async update(payload: ProfileUpdateDto, context: RequestContext): Promise<ProfileDto> {
    const user = await this.findUser(context);
    const changes: Partial<User> = {};
    for (const field of FIELDS) {
      const value = payload[field];
      // An explicit null passes the optional checks, but no field may be empty.
      if (value !== undefined && value !== null && value !== user[field]) {
        Object.assign(changes, { [field]: value });
      }
    }
    if (Object.keys(changes).length > 0) {
      await User.update({ id: user.id }, changes);
      await this.recordChange(user, Object.keys(changes), context);
    }
    return this.toDto(Object.assign(user, changes));
  }

  async changePassword(payload: ProfilePasswordDto, context: RequestContext): Promise<void> {
    const user = await this.findUser(context);
    await this.assertNotLocked(user);

    const matches = isHashedPassword(user.password)
      ? await verifyPassword(payload.currentPassword, user.password)
      : user.password === payload.currentPassword;
    if (!matches) {
      // Counted like a failed sign-in, so an open session can't be used to guess.
      await this.audit.record({
        action: AuditAction.loginFailure,
        context,
        actorUsername: user.username,
        success: false,
        targetType: 'user',
        targetId: user.id,
        targetLabel: user.username,
        metadata: { reason: 'wrong_current_password' },
      });
      // Not 401: the session itself is fine and must not end.
      throw new ForbiddenException('The current password is wrong.');
    }

    await this.users.assertPasswordPolicy(payload.newPassword);
    if (payload.newPassword === payload.currentPassword) {
      throw new BadRequestException('The new password must be different.');
    }
    await User.update({ id: user.id }, { password: await hashPassword(payload.newPassword) });
    await this.recordChange(user, ['password'], context);
  }

  private async assertNotLocked(user: User) {
    const { lockoutMinutes, maxFailedLoginAttempts } = await this.settings.get('security');
    if (maxFailedLoginAttempts === 0) return;
    const windowStart = new Date(Date.now() - lockoutMinutes * 60_000);
    const since =
      user.lastLoginAt && user.lastLoginAt > windowStart ? user.lastLoginAt : windowStart;
    const failures = await this.audit.countFailedLogins(user.username, since);
    if (failures >= maxFailedLoginAttempts) {
      throw new HttpException(
        `Too many failed attempts. Try again in ${lockoutMinutes} minutes.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async findUser({ actorId }: RequestContext): Promise<User> {
    const user = actorId === null ? null : await User.findOneBy({ id: actorId });
    if (!user) throw new UnauthorizedException();
    return user;
  }

  private recordChange(user: User, changedFields: string[], context: RequestContext) {
    return this.audit.record({
      action: AuditAction.userUpdate,
      context,
      targetType: 'user',
      targetId: user.id,
      targetLabel: user.username,
      // Field names only: the values stay out of the log.
      metadata: { changedFields },
    });
  }

  private async toDto(user: User): Promise<ProfileDto> {
    const { minPasswordLength } = await this.settings.get('security');
    return plainToInstance(
      ProfileDto,
      { ...user, minPasswordLength },
      { excludeExtraneousValues: true },
    );
  }
}
