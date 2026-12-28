import { ApiProperty, PickType } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AdminUserUpdateDto } from '../../../admin/dtos/admin-user.dto';
import { UserListDto } from './user.list.dto';

/** What people may change about themselves. The username stays the admin's job. */
export class ProfileUpdateDto extends PickType(AdminUserUpdateDto, [
  'firstName',
  'lastName',
  'gender',
  'birthDate',
  'phoneNumber',
] as const) {}

export class ProfilePasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  newPassword: string;
}

export class ProfileDto extends PickType(UserListDto, [
  'id',
  'firstName',
  'lastName',
  'username',
  'gender',
  'birthDate',
  'phoneNumber',
  'createdAt',
] as const) {
  @Expose()
  @ApiProperty({ example: 8, description: 'Yangi parol uchun eng kam belgi soni.' })
  minPasswordLength: number;
}
