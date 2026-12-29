import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { DailyLimit } from '../../core/guards/request-limit.guard';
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
  // Per address and minute. A whole class may share one address.
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @DailyLimit(200)
  @ApiOperation({ summary: 'Ro‘yxatdan o‘tish (sozlamalarda yoqilgan bo‘lsa)' })
  register(@Body() payload: RegisterDto, @Req() request: AuthenticatedRequest) {
    return this.users.register(payload, getRequestContext(request));
  }
}
