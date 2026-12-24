import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import { RoleCreateDto } from "./dtos/role.create.dto";
import { Role } from "../entities/role.entity";
import { ILike, Not } from "typeorm";
import { RoleUpdateDto } from "./dtos/role.update.dto";
import { UserRole } from "../entities/user-role.entity";
import { plainToInstance } from "class-transformer";
import { RoleListDto } from "./dtos/role.list.dto";
import { Requires } from "../../../core/decorators/requires.decorator";
import { RolePermissionDto } from "./dtos/role.permission.dto";
import { Permission } from "../entities/permission.entity";
import { RolePermission } from "../entities/role-permission.entity";
import { AccessService } from "../../admin/access.service";
import { AdminPolicyService } from "../../admin/admin-policy.service";
import { AuditLogService } from "../../admin/audit-log.service";
import { AuditAction } from "../../admin/audit-actions";
import {
  getRequestContext,
} from "../../admin/request-context";
import type { AuthenticatedRequest } from "../../admin/request-context";
import { handleDatabaseError } from "../../../core/database/database-error";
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
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

@Controller("v1/roles")
@ApiTags("Roles")
@ApiBearerAuth("bearer")
@ApiBadRequestResponse({ description: "So‘rov ma’lumotlari noto‘g‘ri." })
@ApiUnauthorizedResponse({ description: "Kirish tokeni yo‘q yoki noto‘g‘ri." })
@ApiForbiddenResponse({ description: "Amalni bajarish uchun ruxsat yo‘q." })
export class RolePublicController {
  constructor(
    private access: AccessService,
    private policy: AdminPolicyService,
    private audit: AuditLogService,
  ) {}

  @Post("create")
  @Requires("role:create")
  @ApiOperation({ summary: "Yangi rol yaratish" })
  @ApiCreatedResponse({ type: RoleListDto, description: "Rol yaratildi." })
  @ApiConflictResponse({ description: "Bu nomdagi rol mavjud." })
  async create(
    @Body() payload: RoleCreateDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    if (context.actorId !== null) {
      await this.policy.assertCanModifyRole(
        context.actorId,
        Object.assign(new Role(), { title: payload.title }),
        "permissions",
      );
    }
    const alreadyExists = await Role.existsBy({ title: ILike(payload.title) });
    if (alreadyExists) {
      throw new ConflictException("Role with given title already exists.");
    }

    const newRole = Role.create({
      title: payload.title,
      description: payload.description ?? null,
    });
    try {
      await Role.save(newRole);
    } catch (error) {
      handleDatabaseError(error);
    }
    await this.audit.record({
      action: AuditAction.roleCreate,
      context,
      targetType: "role",
      targetId: newRole.id,
      targetLabel: newRole.title,
    });
    return newRole;
  }

  @Get("get-all")
  @Requires("role:get-all")
  @ApiOperation({ summary: "Barcha rollarni olish" })
  @ApiOkResponse({ type: RoleListDto, isArray: true })
  async getAll() {
    const roles = await Role.find();
    return plainToInstance(RoleListDto, roles);
  }

  @Get("get-by-id/:id")
  @Requires("role:get-by-id")
  @ApiOperation({ summary: "ID bo‘yicha rolni olish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ type: RoleListDto })
  @ApiNotFoundResponse({ description: "Rol topilmadi." })
  async getById(@Param("id", ParseIntPipe) id: number) {
    const role = await Role.findOneBy({ id });
    if (!role) {
      throw new NotFoundException("Role with given id does not exist.");
    }

    return role;
  }

  @Patch("update/:id")
  @Requires("role:update")
  @ApiOperation({ summary: "Rol ma’lumotlarini yangilash" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ type: RoleListDto })
  @ApiNotFoundResponse({ description: "Rol topilmadi." })
  @ApiConflictResponse({ description: "Bu nomdagi rol mavjud." })
  async update(
    @Param("id", ParseIntPipe) id: number,
    @Body() payload: RoleUpdateDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    const role = await Role.findOneBy({ id });
    if (!role) {
      throw new NotFoundException("Role with given id does not exist.");
    }
    const previous = { title: role.title, description: role.description };
    if (context.actorId !== null) {
      await this.policy.assertCanModifyRole(context.actorId, role, "update");
      if (payload.title !== undefined) {
        // Renaming a role into an administrator role is an escalation too.
        await this.policy.assertCanModifyRole(
          context.actorId,
          Object.assign(new Role(), { title: payload.title }),
          "permissions",
        );
      }
    }

    role.title = payload.title ?? role.title;
    if (payload.description !== undefined) {
      role.description = payload.description;
    }
    const alreadyExists = await Role.existsBy({
      id: Not(role.id),
      title: ILike(role.title),
    });
    if (alreadyExists) {
      throw new ConflictException("Role with given title already exists.");
    }

    try {
      await Role.save(role);
    } catch (error) {
      handleDatabaseError(error);
    }
    await this.clearPermissionsCache(role.id);
    await this.audit.record({
      action: AuditAction.roleUpdate,
      context,
      targetType: "role",
      targetId: role.id,
      targetLabel: role.title,
      metadata: {
        from: previous,
        to: { title: role.title, description: role.description },
      },
    });

    return role;
  }

  @Delete("delete/:id")
  @Requires("role:delete")
  @ApiOperation({ summary: "Rolni o‘chirish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ description: "Rol o‘chirildi." })
  @ApiNotFoundResponse({ description: "Rol topilmadi." })
  async delete(
    @Param("id", ParseIntPipe) id: number,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    const role = await Role.findOneBy({ id });
    if (!role) {
      throw new NotFoundException("Role with given id does not exist.");
    }
    if (context.actorId !== null) {
      await this.policy.assertCanModifyRole(context.actorId, role, "delete");
    }

    const isUsed = await UserRole.existsBy({ roleId: role.id });
    if (isUsed) {
      throw new BadRequestException("Role is being used.");
    }

    await Role.remove(role);
    await this.audit.record({
      action: AuditAction.roleDelete,
      context,
      targetType: "role",
      targetId: id,
      targetLabel: role.title,
    });
  }

  @Get("get-permissions/:id")
  @Requires("role:get-by-id")
  @ApiOperation({ summary: "Rolga biriktirilgan ruxsatlarni olish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiOkResponse({ description: "Ruxsatlar ro‘yxati." })
  @ApiNotFoundResponse({ description: "Rol topilmadi." })
  async getPermissions(@Param("id", ParseIntPipe) id: number) {
    const roleExists = await Role.existsBy({ id });
    if (!roleExists) {
      throw new NotFoundException("Role with given id does not exist.");
    }

    return RolePermission.find({
      where: { roleId: id },
      relations: { permission: true },
    });
  }

  @Post("assign-permission/:id")
  @Requires("role:assign-permission")
  @ApiOperation({ summary: "Ruxsatni rolga biriktirish" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiCreatedResponse({
    description: "Ruxsat rolga biriktirildi.",
    schema: { example: { roleId: 1, permissionId: 1 } },
  })
  @ApiNotFoundResponse({ description: "Rol yoki ruxsat topilmadi." })
  @ApiConflictResponse({ description: "Ruxsat allaqachon biriktirilgan." })
  async assignPermission(
    @Param("id", ParseIntPipe) id: number,
    @Body() payload: RolePermissionDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    const role = await Role.findOneBy({ id });
    if (!role) {
      throw new NotFoundException("Role with given id does not exist.");
    }

    const permission = await Permission.findOneBy({
      id: payload.permissionId,
    });
    if (!permission) {
      throw new NotFoundException("Permission with given id does not exist.");
    }
    const permissionKey = `${permission.resource}:${permission.action}`;
    if (context.actorId !== null) {
      await this.policy.assertCanModifyRole(context.actorId, role, "permissions");
      await this.policy.assertCanGrantPermission(context.actorId, permissionKey);
    }

    const alreadyAssigned = await RolePermission.existsBy({
      roleId: id,
      permissionId: payload.permissionId,
    });
    if (alreadyAssigned) {
      throw new ConflictException(
        "Permission is already assigned to this role.",
      );
    }

    try {
      await RolePermission.save(
        RolePermission.create({
          roleId: id,
          permissionId: payload.permissionId,
        }),
      );
    } catch (error) {
      handleDatabaseError(error);
    }
    await this.clearPermissionsCache(id);
    await this.audit.record({
      action: AuditAction.rolePermissionAssign,
      context,
      targetType: "role",
      targetId: id,
      targetLabel: role.title,
      metadata: { permission: permissionKey },
    });
    return { roleId: id, permissionId: payload.permissionId };
  }

  @Delete("remove-permission/:id/:permissionId")
  @Requires("role:remove-permission")
  @ApiOperation({ summary: "Ruxsatni roldan olib tashlash" })
  @ApiParam({ name: "id", type: Number, example: 1 })
  @ApiParam({ name: "permissionId", type: Number, example: 2 })
  @ApiOkResponse({ description: "Ruxsat roldan olib tashlandi." })
  @ApiNotFoundResponse({ description: "Biriktirilgan ruxsat topilmadi." })
  async removePermission(
    @Param("id", ParseIntPipe) id: number,
    @Param("permissionId", ParseIntPipe) permissionId: number,
    @Req() request?: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    const rolePermission = await RolePermission.findOne({
      where: { roleId: id, permissionId },
      relations: { role: true, permission: true },
    });
    if (!rolePermission) {
      throw new NotFoundException("Role permission assignment does not exist.");
    }
    if (context.actorId !== null) {
      await this.policy.assertCanModifyRole(
        context.actorId,
        rolePermission.role,
        "permissions",
      );
    }

    await RolePermission.remove(rolePermission);
    await this.clearPermissionsCache(id);
    await this.audit.record({
      action: AuditAction.rolePermissionRemove,
      context,
      targetType: "role",
      targetId: id,
      targetLabel: rolePermission.role.title,
      metadata: {
        permission: `${rolePermission.permission.resource}:${rolePermission.permission.action}`,
      },
    });
  }

  private async clearPermissionsCache(roleId: number) {
    const userRoles = await UserRole.findBy({ roleId });
    await Promise.all(
      [...new Set(userRoles.map(({ userId }) => userId))].map((userId) =>
        this.access.invalidate(userId),
      ),
    );
  }
}
