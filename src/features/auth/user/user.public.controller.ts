import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { User } from "../entities/user.entity";
import { JwtService } from "@nestjs/jwt";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { IsString, MaxLength, MinLength } from "class-validator";
import { Permission } from "../entities/permission.entity";
import { UserCreateDto } from "./dtos/user.create.dto";
import { UserUpdateDto } from "./dtos/user.update.dto";
import { UserListDto } from "./dtos/user.list.dto";
import { UserRoleDto } from "./dtos/user.role.dto";
import { UserPermissionDto } from "./dtos/user.permission.dto";
import { UserPermission } from "../entities/user-permission.entity";
import { UserRole } from "../entities/user-role.entity";
import { plainToInstance } from "class-transformer";
import { Requires } from "../../../core/decorators/requires.decorator";
import { hashPassword, isHashedPassword, verifyPassword } from "./password";
import { handleDatabaseError } from "../../../core/database/database-error";
import { UserStatus } from "../../../core/database/enums";
import { AccessService } from "../../admin/access.service";
import { AdminPolicyService } from "../../admin/admin-policy.service";
import { AdminUsersService } from "../../admin/admin-users.service";
import { AuditLogService } from "../../admin/audit-log.service";
import { AuditAction } from "../../admin/audit-actions";
import { SettingsService } from "../../admin/settings.service";
import {
  getRequestContext,
} from "../../admin/request-context";
import type { AuthenticatedRequest } from "../../admin/request-context";

const UNKNOWN_USER_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(64)}`;

export class UserSignInDto {
  @ApiProperty({ example: "ada.lovelace" })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  login: string;

  @ApiProperty({ example: "ExamplePassword123!" })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

@Controller("v1/users")
@ApiBadRequestResponse({ description: "So‘rov ma’lumotlari noto‘g‘ri." })
@ApiUnauthorizedResponse({ description: "Kirish tokeni yo‘q yoki noto‘g‘ri." })
export class UserPublicController {
  constructor(
    private jwt: JwtService,
    private access: AccessService,
    private users: AdminUsersService,
    private policy: AdminPolicyService,
    private audit: AuditLogService,
    private settings: SettingsService,
  ) {}

  @Post("create")
  @Requires("user:create")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Yangi foydalanuvchi yaratish" })
  @ApiCreatedResponse({
    type: UserListDto,
    description: "Foydalanuvchi yaratildi.",
  })
  @ApiConflictResponse({ description: "Bu nomdagi foydalanuvchi mavjud." })
  async create(
    @Body() payload: UserCreateDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const view = await this.users.create(payload, getRequestContext(request));
    return this.toUserListDto(view as unknown as User);
  }

  @Get("get-all")
  @Requires("user:get-all")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Barcha foydalanuvchilarni olish" })
  @ApiOkResponse({ type: UserListDto, isArray: true })
  async getAll() {
    const users = await User.find();
    return this.toUserListDto(users);
  }

  @Get("get-by-id/:id")
  @Requires("user:get-by-id")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "ID bo‘yicha foydalanuvchini olish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ type: UserListDto })
  @ApiNotFoundResponse({ description: "Foydalanuvchi topilmadi." })
  async getById(@Param("id", ParseIntPipe) id: number) {
    const user = await User.findOneBy({ id });
    if (!user) {
      throw new NotFoundException("User with given id does not exist.");
    }

    return this.toUserListDto(user);
  }

  @Patch("update/:id")
  @Requires("user:update")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Foydalanuvchi ma’lumotlarini yangilash" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ type: UserListDto })
  @ApiNotFoundResponse({ description: "Foydalanuvchi topilmadi." })
  @ApiConflictResponse({ description: "Bu nomdagi foydalanuvchi mavjud." })
  async update(
    @Param("id", ParseIntPipe) id: number,
    @Body() payload: UserUpdateDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const view = await this.users.update(id, payload, getRequestContext(request));
    return this.toUserListDto(view as unknown as User);
  }

  @Delete("delete/:id")
  @Requires("user:delete")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Foydalanuvchini o‘chirish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ description: "Foydalanuvchi o‘chirildi." })
  @ApiNotFoundResponse({ description: "Foydalanuvchi topilmadi." })
  async delete(
    @Param("id", ParseIntPipe) id: number,
    @Req() request?: AuthenticatedRequest,
  ) {
    await this.users.delete(id, getRequestContext(request));
  }

  @Post("assign-role/:id")
  @Requires("user:assign-role")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Rolni foydalanuvchiga biriktirish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiCreatedResponse({
    description: "Rol foydalanuvchiga biriktirildi.",
    schema: { example: { userId: 1, roleId: 1 } },
  })
  @ApiNotFoundResponse({ description: "Foydalanuvchi yoki rol topilmadi." })
  @ApiConflictResponse({ description: "Rol allaqachon biriktirilgan." })
  async assignRole(
    @Param("id", ParseIntPipe) id: number,
    @Body() payload: UserRoleDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return this.users.addRole(id, payload.roleId, getRequestContext(request));
  }

  @Delete("remove-role/:id/:roleId")
  @Requires("user:remove-role")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Rolni foydalanuvchidan olib tashlash" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiParam({ name: "roleId", type: Number, example: 1 })
  @ApiOkResponse({ description: "Rol foydalanuvchidan olib tashlandi." })
  @ApiNotFoundResponse({ description: "Biriktirilgan rol topilmadi." })
  async removeRole(
    @Param("id", ParseIntPipe) id: number,
    @Param("roleId", ParseIntPipe) roleId: number,
    @Req() request?: AuthenticatedRequest,
  ) {
    await this.users.removeRole(id, roleId, getRequestContext(request));
  }

  @Get("get-roles/:id")
  @Requires("user:get-by-id")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Foydalanuvchi rollarini olish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ description: "Foydalanuvchi rollari." })
  @ApiNotFoundResponse({ description: "Foydalanuvchi topilmadi." })
  async getRoles(@Param("id", ParseIntPipe) id: number) {
    const userExists = await User.existsBy({ id });
    if (!userExists) {
      throw new NotFoundException("User with given id does not exist.");
    }

    return UserRole.find({
      where: { userId: id },
      relations: { role: true },
    });
  }

  @Get("get-permissions/:id")
  @Requires("user:get-by-id")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Foydalanuvchi ruxsatlarini olish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ description: "Foydalanuvchi ruxsatlari." })
  @ApiNotFoundResponse({ description: "Foydalanuvchi topilmadi." })
  async getPermissions(@Param("id", ParseIntPipe) id: number) {
    const userExists = await User.existsBy({ id });
    if (!userExists) {
      throw new NotFoundException("User with given id does not exist.");
    }

    return UserPermission.find({
      where: { userId: id },
      relations: { permission: true },
    });
  }

  @Post("assign-permission/:id")
  @Requires("user:assign-permission")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({
    summary: "Foydalanuvchiga bevosita ruxsat berish yoki bekor qilish",
  })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiCreatedResponse({
    description: "Foydalanuvchi ruxsati yangilandi.",
    schema: { example: { userId: 1, permissionId: 1, isAllowed: true } },
  })
  @ApiNotFoundResponse({ description: "Foydalanuvchi yoki ruxsat topilmadi." })
  async assignPermission(
    @Param("id", ParseIntPipe) id: number,
    @Body() payload: UserPermissionDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    const user = await User.findOneBy({ id });
    if (!user) {
      throw new NotFoundException("User with given id does not exist.");
    }

    const permission = await Permission.findOneBy({ id: payload.permissionId });
    if (!permission) {
      throw new NotFoundException("Permission with given id does not exist.");
    }
    const permissionKey = `${permission.resource}:${permission.action}`;
    if (context.actorId !== null) {
      // Admins can't widen their own access or grant what they don't hold.
      await this.policy.assertCanManageAccount(context.actorId, id);
      if (payload.isAllowed) {
        await this.policy.assertCanGrantPermission(context.actorId, permissionKey);
      }
    }

    let userPermission = await UserPermission.findOneBy({
      userId: id,
      permissionId: payload.permissionId,
    });
    if (!userPermission) {
      userPermission = UserPermission.create({
        userId: id,
        permissionId: payload.permissionId,
        isAllowed: payload.isAllowed,
      });
    } else {
      userPermission.isAllowed = payload.isAllowed;
    }

    try {
      await UserPermission.save(userPermission);
    } catch (error) {
      handleDatabaseError(error);
    }
    await this.access.invalidate(id);
    await this.audit.record({
      action: AuditAction.userPermissionAssign,
      context,
      targetType: "user",
      targetId: id,
      targetLabel: user.username,
      metadata: { permission: permissionKey, isAllowed: payload.isAllowed },
    });
    return {
      userId: id,
      permissionId: payload.permissionId,
      isAllowed: payload.isAllowed,
    };
  }

  @Delete("remove-permission/:id/:permissionId")
  @Requires("user:remove-permission")
  @ApiTags("Users")
  @ApiBearerAuth("bearer")
  @ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
  @ApiOperation({ summary: "Bevosita ruxsatni foydalanuvchidan olib tashlash" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiParam({ name: "permissionId", type: Number, example: 2 })
  @ApiOkResponse({ description: "Ruxsat foydalanuvchidan olib tashlandi." })
  @ApiNotFoundResponse({ description: "Foydalanuvchi ruxsati topilmadi." })
  async removePermission(
    @Param("id", ParseIntPipe) id: number,
    @Param("permissionId", ParseIntPipe) permissionId: number,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    const userPermission = await UserPermission.findOne({
      where: { userId: id, permissionId },
      relations: { permission: true, user: true },
    });
    if (!userPermission) {
      throw new NotFoundException("User permission override does not exist.");
    }
    if (context.actorId !== null) {
      await this.policy.assertCanManageAccount(context.actorId, id);
      // Removing a deny override grants access, so it is checked like a grant.
      if (!userPermission.isAllowed) {
        await this.policy.assertCanGrantPermission(
          context.actorId,
          `${userPermission.permission.resource}:${userPermission.permission.action}`,
        );
      }
    }

    await UserPermission.remove(userPermission);
    await this.access.invalidate(id);
    await this.audit.record({
      action: AuditAction.userPermissionRemove,
      context,
      targetType: "user",
      targetId: id,
      targetLabel: userPermission.user?.username ?? null,
      metadata: {
        permission: `${userPermission.permission.resource}:${userPermission.permission.action}`,
        wasAllowed: userPermission.isAllowed,
      },
    });
  }

  @Post("sign-in")
  // Per address and minute, on top of the lock on one account in Settings.
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @ApiTags("Auth")
  @ApiOperation({ summary: "Foydalanuvchi tizimga kirishi" })
  @ApiOkResponse({
    description: "Kirish muvaffaqiyatli.",
    schema: {
      example: {
        accessToken: "<JWT token>",
        permissions: ["user:get-all"],
        username: "ada",
        isSuperAdmin: false,
      },
    },
  })
  @ApiUnauthorizedResponse({ description: "Login yoki parol noto‘g‘ri." })
  async signIn(
    @Body() payload: UserSignInDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = { ...getRequestContext(request), actorId: null };
    const login = payload.login.trim();
    const security = await this.settings.get("security");
    const user = await User.findOneBy({ username: login });
    const target = user
      ? { targetType: "user", targetId: user.id, targetLabel: user.username }
      : { targetType: "user", targetLabel: login };

    if (security.maxFailedLoginAttempts > 0) {
      const windowStart = new Date(Date.now() - security.lockoutMinutes * 60_000);
      // A successful login resets the counter.
      const since =
        user?.lastLoginAt && user.lastLoginAt > windowStart
          ? user.lastLoginAt
          : windowStart;
      const failures = await this.audit.countFailedLogins(login, since);
      if (failures >= security.maxFailedLoginAttempts) {
        await this.audit.record({
          action: AuditAction.loginBlocked,
          context,
          actorUsername: login,
          success: false,
          ...target,
          metadata: { reason: "too_many_attempts", failures },
        });
        throw new HttpException(
          `Too many failed sign-in attempts. Try again in ${security.lockoutMinutes} minutes.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // An unknown name takes as long as a wrong password, so names can't be guessed.
    const passwordMatches = !user
      ? await verifyPassword(payload.password, UNKNOWN_USER_HASH).then(() => false)
      : isHashedPassword(user.password)
        ? await verifyPassword(payload.password, user.password)
        : user.password === payload.password;
    if (!user || !passwordMatches) {
      await this.audit.record({
        action: AuditAction.loginFailure,
        context,
        actorUsername: login,
        success: false,
        ...target,
        metadata: { reason: user ? "wrong_password" : "unknown_user" },
      });
      throw new UnauthorizedException("Wrong login or password.");
    }

    const blockedContext = { ...context, actorId: user.id };
    if (user.status !== UserStatus.active) {
      await this.audit.record({
        action: AuditAction.loginBlocked,
        context: blockedContext,
        success: false,
        ...target,
        metadata: { reason: `account_${user.status}` },
      });
      throw new ForbiddenException(
        user.status === UserStatus.suspended
          ? "Your account is suspended."
          : "Your account is inactive.",
      );
    }

    const access = await this.access.getAccess(user.id);
    const platform = await this.settings.get("platform");
    if (platform.maintenanceMode && !access.isSuperAdmin) {
      await this.audit.record({
        action: AuditAction.loginBlocked,
        context: blockedContext,
        success: false,
        ...target,
        metadata: { reason: "maintenance" },
      });
      throw new ServiceUnavailableException(
        platform.maintenanceMessage || "The platform is under maintenance.",
      );
    }

    if (!isHashedPassword(user.password)) {
      user.password = await hashPassword(payload.password);
    }
    user.lastLoginAt = new Date();
    await User.save(user);

    const accessToken = await this.jwt.signAsync(
      { id: user.id },
      { expiresIn: `${security.sessionHours}h` },
    );
    await this.audit.record({
      action: AuditAction.loginSuccess,
      context: blockedContext,
      ...target,
    });

    return {
      accessToken,
      permissions: await this.access.listEffectivePermissions(user.id),
      username: user.username,
      isSuperAdmin: access.isSuperAdmin,
    };
  }

  private toUserListDto<T extends User | User[]>(users: T) {
    return plainToInstance(UserListDto, users, {
      excludeExtraneousValues: true,
    });
  }
}
