import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequiresKey } from '../decorators/requires.decorator';
import { AccessService } from '../../features/admin/access.service';
import { SettingsService } from '../../features/admin/settings.service';
import { UserStatus } from '../database/enums';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private access: AccessService,
    private settings: SettingsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions: string[] = this.reflector.getAllAndMerge(
      RequiresKey,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    if (!request.user) {
      return requiredPermissions.length === 0;
    }

    // A valid token is not enough: the account must still exist and be active.
    const status = await this.access.getStatus(request.user.id);
    if (status === null) {
      throw new UnauthorizedException('Account no longer exists.');
    }
    if (status !== UserStatus.active) {
      throw new ForbiddenException(
        status === UserStatus.suspended
          ? 'Your account is suspended.'
          : 'Your account is inactive.',
      );
    }

    if (await this.access.isSignedOut(request.user)) {
      throw new UnauthorizedException('Please sign in again.');
    }

    const access = await this.access.getAccess(request.user.id);
    const platform = await this.settings.get('platform');
    if (platform.maintenanceMode && !access.isSuperAdmin) {
      throw new ServiceUnavailableException(
        platform.maintenanceMessage || 'The platform is under maintenance.',
      );
    }

    if (access.isSuperAdmin) return true;
    return requiredPermissions.every((requirement) =>
      access.permissions.has(requirement),
    );
  }
}
