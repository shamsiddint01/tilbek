import { Body, Controller, Get, HttpCode, Patch, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { getRequestContext } from '../../admin/request-context';
import type { AuthenticatedRequest } from '../../admin/request-context';
import { ProfileDto, ProfilePasswordDto, ProfileUpdateDto } from './dtos/profile.dto';
import { ProfileService } from './profile.service';

/** Needs a sign-in but no permission: everyone owns their own profile. */
@Controller('v1/profile')
@ApiTags('Profile')
@ApiBearerAuth('bearer')
@ApiUnauthorizedResponse({ description: 'Kirish tokeni yo‘q yoki noto‘g‘ri.' })
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'O‘z profilini olish' })
  @ApiOkResponse({ type: ProfileDto })
  get(@Req() request: AuthenticatedRequest) {
    return this.profile.get(getRequestContext(request));
  }

  @Patch()
  @ApiOperation({ summary: 'O‘z profilini yangilash' })
  @ApiOkResponse({ type: ProfileDto })
  @ApiBadRequestResponse({ description: 'So‘rov ma’lumotlari noto‘g‘ri.' })
  update(@Body() payload: ProfileUpdateDto, @Req() request: AuthenticatedRequest) {
    return this.profile.update(payload, getRequestContext(request));
  }

  @Post('password')
  @HttpCode(204)
  @ApiOperation({ summary: 'O‘z parolini almashtirish' })
  @ApiNoContentResponse({ description: 'Parol almashtirildi.' })
  @ApiBadRequestResponse({ description: 'Yangi parol talablarga mos emas.' })
  @ApiForbiddenResponse({ description: 'Joriy parol noto‘g‘ri.' })
  @ApiTooManyRequestsResponse({ description: 'Juda ko‘p noto‘g‘ri urinish.' })
  changePassword(@Body() payload: ProfilePasswordDto, @Req() request: AuthenticatedRequest) {
    return this.profile.changePassword(payload, getRequestContext(request));
  }
}
