import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminUsersService } from './admin-users.service';
import { SettingsService } from './settings.service';
import { RegisterDto } from './dtos/admin-user.dto';
import { getRequestContext } from './request-context';
import type { AuthenticatedRequest } from './request-context';

@Controller('v1')
@ApiTags('Public')
export class PublicSettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly users: AdminUsersService,
  ) {}

  @Get('settings/public')
  @ApiOperation({ summary: 'Kirishdan oldin ko‘rinadigan sozlamalar' })
  getPublicSettings() {
    return this.settings.getPublic();
  }

  @Post('auth/register')
  @ApiOperation({ summary: 'Ro‘yxatdan o‘tish (sozlamalarda yoqilgan bo‘lsa)' })
  register(@Body() payload: RegisterDto, @Req() request: AuthenticatedRequest) {
    return this.users.register(payload, getRequestContext(request));
  }
}
