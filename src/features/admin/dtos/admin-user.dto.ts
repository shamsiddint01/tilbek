import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Gender, UserStatus } from '../../../core/database/enums';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class PaginationQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class AdminUserListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Name, username or phone number.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(trim)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  roleId?: number;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ enum: ['createdAt', 'username', 'lastLoginAt', 'name'] })
  @IsOptional()
  @IsIn(['createdAt', 'username', 'lastLoginAt', 'name'])
  sort?: 'createdAt' | 'username' | 'lastLoginAt' | 'name';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';
}

export class AdminUserUpdateDto {
  @ApiPropertyOptional({ example: 'Ada' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(32)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Lovelace' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(32)
  lastName?: string;

  @ApiPropertyOptional({ example: 'ada.lovelace' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(64)
  username?: string;

  @ApiPropertyOptional({ nullable: true, example: null })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  profileImage?: string | null;

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({ example: '1990-12-10' })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({ description: 'Leave out to keep the current password.' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password?: string;

  @ApiPropertyOptional({ example: '+998901234567' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(32)
  phoneNumber?: string;
}

export class AdminUserCreateDto {
  @ApiProperty({ example: 'Ada' })
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(32)
  firstName: string;

  @ApiProperty({ example: 'Lovelace' })
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(32)
  lastName: string;

  @ApiProperty({ example: 'ada.lovelace' })
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(64)
  username: string;

  @ApiPropertyOptional({ nullable: true, example: null })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  profileImage?: string | null;

  @ApiProperty({ enum: Gender })
  @IsEnum(Gender)
  gender: Gender;

  @ApiProperty({ example: '1990-12-10' })
  @IsDateString()
  birthDate: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;

  @ApiProperty({ example: '+998901234567' })
  @IsString()
  @Transform(trim)
  @MinLength(1)
  @MaxLength(32)
  phoneNumber: string;

  @ApiPropertyOptional({ type: [Number], description: 'Roles to give the new account.' })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  @Min(1, { each: true })
  roleIds?: number[];

  @ApiPropertyOptional({ enum: UserStatus, default: UserStatus.active })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}

export class UserStatusDto {
  @ApiProperty({ enum: UserStatus })
  @IsEnum(UserStatus)
  status: UserStatus;

  @ApiPropertyOptional({ description: 'Shown to admins; recommended for suspensions.' })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(256)
  reason?: string;
}

export class UserRolesDto {
  @ApiProperty({ type: [Number] })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  @Min(1, { each: true })
  roleIds: number[];
}

export class AuditLogQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(trim)
  search?: string;

  @ApiPropertyOptional({ example: 'user.create' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  action?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  actorId?: number;

  @ApiPropertyOptional({ example: 'user' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  targetType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  targetId?: string;

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsIn(['true', 'false'])
  success?: 'true' | 'false';

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class RegisterDto {
  @ApiProperty() @IsString() @Transform(trim) @MinLength(1) @MaxLength(32)
  firstName: string;

  @ApiProperty() @IsString() @Transform(trim) @MinLength(1) @MaxLength(32)
  lastName: string;

  @ApiProperty() @IsString() @Transform(trim) @MinLength(3) @MaxLength(64)
  username: string;

  @ApiProperty({ enum: Gender }) @IsEnum(Gender)
  gender: Gender;

  @ApiProperty({ example: '2000-01-01' }) @IsDateString()
  birthDate: string;

  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128)
  password: string;

  @ApiProperty() @IsString() @Transform(trim) @MinLength(1) @MaxLength(32)
  phoneNumber: string;
}
