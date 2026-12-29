import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export const SETTINGS_SECTIONS = [
  'general',
  'platform',
  'registration',
  'security',
  'notifications',
  'announcement',
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export class GeneralSettingsDto {
  @ApiProperty({ example: 'BlackPearl' })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  appName: string;

  @ApiProperty({ example: 'support@example.com', description: 'Empty to hide.' })
  @IsString()
  @MaxLength(128)
  @ValidateIf((_, value) => value !== '')
  @IsEmail()
  supportEmail: string;

  @ApiProperty({ enum: ['uz', 'en', 'ru'] })
  @IsIn(['uz', 'en', 'ru'])
  defaultLocale: 'uz' | 'en' | 'ru';
}

export class PlatformSettingsDto {
  @ApiProperty({ description: 'Only Super Admins can use the app while on.' })
  @IsBoolean()
  maintenanceMode: boolean;

  @ApiProperty({ example: '' })
  @IsString()
  @MaxLength(280)
  maintenanceMessage: string;

  @ApiProperty({ minimum: 10, maximum: 100 })
  @IsInt()
  @Min(10)
  @Max(100)
  defaultPageSize: number;
}

export class RegistrationSettingsDto {
  @ApiProperty({ description: 'Allow public self-registration.' })
  @IsBoolean()
  enabled: boolean;

  @ApiProperty({ description: 'New accounts start inactive until approved.' })
  @IsBoolean()
  requireApproval: boolean;

  @ApiPropertyOptional({ nullable: true, description: 'Role given to new accounts.' })
  @IsOptional()
  @IsInt()
  @Min(1)
  defaultRoleId: number | null;
}

export class SecuritySettingsDto {
  @ApiProperty({ minimum: 6, maximum: 128 })
  @IsInt()
  @Min(6)
  @Max(128)
  minPasswordLength: number;

  @ApiProperty({ minimum: 0, maximum: 50, description: '0 disables lockouts.' })
  @IsInt()
  @Min(0)
  @Max(50)
  maxFailedLoginAttempts: number;

  @ApiProperty({ minimum: 1, maximum: 1440 })
  @IsInt()
  @Min(1)
  @Max(1440)
  lockoutMinutes: number;

  @ApiProperty({ minimum: 1, maximum: 168 })
  @IsInt()
  @Min(1)
  @Max(168)
  sessionHours: number;
}

export class NotificationSettingsDto {
  @ApiProperty({ minimum: 1, maximum: 1000 })
  @IsInt()
  @Min(1)
  @Max(1000)
  failedLoginAlertThreshold: number;

  @ApiProperty()
  @IsBoolean()
  notifyNewRegistrations: boolean;

  @ApiProperty()
  @IsBoolean()
  notifySuspensions: boolean;

  @ApiProperty()
  @IsBoolean()
  notifyPendingApprovals: boolean;
}

export class AnnouncementSettingsDto {
  @ApiProperty({ description: 'Show the message to everyone who is signed in to the learner site.' })
  @IsBoolean()
  enabled: boolean;

  @ApiProperty({ example: '' })
  @IsString()
  @MaxLength(280)
  message: string;
}

export interface SystemSettings {
  general: GeneralSettingsDto;
  platform: PlatformSettingsDto;
  registration: RegistrationSettingsDto;
  security: SecuritySettingsDto;
  notifications: NotificationSettingsDto;
  announcement: AnnouncementSettingsDto;
}

export const SETTINGS_DTOS = {
  general: GeneralSettingsDto,
  platform: PlatformSettingsDto,
  registration: RegistrationSettingsDto,
  security: SecuritySettingsDto,
  notifications: NotificationSettingsDto,
  announcement: AnnouncementSettingsDto,
} as const;

export const DEFAULT_SETTINGS: SystemSettings = {
  general: { appName: 'BlackPearl', supportEmail: '', defaultLocale: 'uz' },
  platform: { maintenanceMode: false, maintenanceMessage: '', defaultPageSize: 20 },
  registration: { enabled: false, requireApproval: true, defaultRoleId: null },
  security: {
    minPasswordLength: 8,
    maxFailedLoginAttempts: 5,
    lockoutMinutes: 15,
    sessionHours: 3,
  },
  notifications: {
    failedLoginAlertThreshold: 5,
    notifyNewRegistrations: true,
    notifySuspensions: true,
    notifyPendingApprovals: true,
  },
  announcement: { enabled: false, message: '' },
};
