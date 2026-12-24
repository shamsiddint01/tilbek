import { Global, Module } from '@nestjs/common';
import { AccessService } from './access.service';
import { AdminController } from './admin.controller';
import { AdminOverviewService } from './admin-overview.service';
import { AdminPolicyService } from './admin-policy.service';
import { AdminUsersService } from './admin-users.service';
import { AuditLogService } from './audit-log.service';
import { PublicSettingsController } from './public-settings.controller';
import { SettingsService } from './settings.service';

/**
 * Global so the app-wide guards and the auth controllers can share the same
 * access, policy, audit and settings services.
 */
@Global()
@Module({
  controllers: [AdminController, PublicSettingsController],
  providers: [
    AccessService,
    AdminPolicyService,
    AuditLogService,
    SettingsService,
    AdminUsersService,
    AdminOverviewService,
  ],
  exports: [
    AccessService,
    AdminPolicyService,
    AuditLogService,
    SettingsService,
    AdminUsersService,
  ],
})
export class AdminModule {}
