import { Module } from '@nestjs/common';
import { RolePublicController } from './role/role.public.controller';
import { PermissionPublicController } from './permission/permission.public.controller';
import { UserPublicController } from './user/user.public.controller';
import { ProfileController } from './user/profile.controller';
import { ProfileService } from './user/profile.service';

@Module({
  controllers: [
    RolePublicController,
    PermissionPublicController,
    UserPublicController,
    ProfileController,
  ],
  providers: [ProfileService],
})
export class AuthModule {}
