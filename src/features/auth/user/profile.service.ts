import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { plainToInstance } from 'class-transformer';
import { AccessService } from '../../admin/access.service';
import { AdminUsersService } from '../../admin/admin-users.service';
import { AuditAction } from '../../admin/audit-actions';
import { AuditLogService } from '../../admin/audit-log.service';
import { LoginLockService } from '../../admin/login-lock.service';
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
    private readonly access: AccessService,
    private readonly jwt: JwtService,
    private readonly loginLock: LoginLockService,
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

  /** Ends every other session and returns a new sign-in for this one. */
  async changePassword(payload: ProfilePasswordDto, context: RequestContext) {
    const user = await this.findUser(context);
    return this.loginLock.inTurn(user.username, () => this.replacePassword(user, payload, context));
  }

  private async replacePassword(user: User, payload: ProfilePasswordDto, context: RequestContext) {
    await this.assertNotLocked(user, context);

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
    const password = await hashPassword(payload.newPassword);
    await User.update({ id: user.id }, { password, signedOutAt: new Date() });
    await this.access.invalidate(user.id);
    await this.recordChange(user, ['password'], context);
    const { sessionHours } = await this.settings.get('security');
    const accessToken = await this.jwt.signAsync(
      { id: user.id, at: Date.now() },
      { expiresIn: `${sessionHours}h` },
    );
    return { accessToken };
  }

  private async assertNotLocked(user: User, context: RequestContext) {
    const minutes = await this.loginLock.getLock(user.username, context.ipAddress);
    if (minutes === null) return;
    throw new HttpException(
      `Too many failed attempts. Try again in ${minutes} minutes.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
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
