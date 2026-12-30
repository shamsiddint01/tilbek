import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsService } from './settings.service';

@Controller('v1')
@ApiTags('Public')
export class PublicSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('settings/public')
  @ApiOperation({ summary: 'Kirishdan oldin ko‘rinadigan sozlamalar' })
  getPublicSettings() {
    return this.settings.getPublic();
  }
}
