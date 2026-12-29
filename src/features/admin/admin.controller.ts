import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { In } from 'typeorm';
import { Requires } from '../../core/decorators/requires.decorator';
import { Role } from '../auth/entities/role.entity';
import { User } from '../auth/entities/user.entity';
import { AuditLog } from './entities/audit-log.entity';
import { AccessService } from './access.service';
import { AdminOverviewService } from './admin-overview.service';
import { AdminPolicyService } from './admin-policy.service';
import { AdminUsersService } from './admin-users.service';
import { AuditLogService } from './audit-log.service';
import { AuditAction } from './audit-actions';
import { SettingsService } from './settings.service';
import {
  isAdministratorRoleTitle,
  isSuperAdminRoleTitle,
} from './admin-roles';
import {
  getRequestContext,
  requireActorId,
} from './request-context';
import type { AuthenticatedRequest } from './request-context';
import {
  AdminUserCreateDto,
  AdminUserListQueryDto,
  AdminUserUpdateDto,
  AuditLogQueryDto,
  UserRolesDto,
  UserStatusDto,
} from './dtos/admin-user.dto';
import { InsightsService } from './insights.service';

function toAuditFilters(query: AuditLogQueryDto) {
  return {
    search: query.search,
    action: query.action,
    actorId: query.actorId,
    targetType: query.targetType,
    targetId: query.targetId,
    success: query.success === undefined ? undefined : query.success === 'true',
    from: query.from ? new Date(query.from) : undefined,
    // A bare date means "through the end of that day".
    to: query.to
      ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(query.to) ? `${query.to}T23:59:59.999Z` : query.to)
      : undefined,
  };
}

@Controller('v1/admin')
@ApiTags('Admin')
@ApiBearerAuth('bearer')
@ApiBadRequestResponse({ description: 'So‘rov ma’lumotlari noto‘g‘ri.' })
@ApiUnauthorizedResponse({ description: 'Kirish tokeni yo‘q yoki noto‘g‘ri.' })
@ApiForbiddenResponse({ description: 'Amalni bajarish uchun ruxsat yo‘q.' })
export class AdminController {
  constructor(
    private readonly access: AccessService,
    private readonly overview: AdminOverviewService,
    private readonly users: AdminUsersService,
    private readonly policy: AdminPolicyService,
    private readonly audit: AuditLogService,
    private readonly settings: SettingsService,
    private readonly insights: InsightsService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Joriy foydalanuvchi va uning ruxsatlari' })
  async me(@Req() request: AuthenticatedRequest) {
    const actorId = request.user?.id;
    if (!actorId) throw new UnauthorizedException();
    const [user, permissions] = await Promise.all([
      this.users.findView(actorId),
      this.access.listEffectivePermissions(actorId),
    ]);
    return { user, permissions, isSuperAdmin: user.isSuperAdmin };
  }

  @Get('overview')
  @Requires('admin-panel:view')
  @ApiOperation({ summary: 'Super Admin boshqaruv paneli statistikasi' })
  getOverview() {
    return this.overview.getOverview();
  }

  @Get('learning')
  @Requires('admin-panel:view')
  @ApiOperation({ summary: 'O‘rganish statistikasi va to‘ldirilmagan so‘zlar' })
  getLearning() {
    return this.insights.getLearning();
  }

  @Get('security')
  @Requires('admin:manage')
  @ApiOperation({ summary: 'Bloklangan akkauntlar va shubhali kirishlar (Super Admin)' })
  getSecurity() {
    return this.insights.getSecurity();
  }

  @Get('users')
  @Requires('user:get-all')
  @ApiOperation({ summary: 'Foydalanuvchilarni qidirish, filtrlash va sahifalash' })
  listUsers(@Query() query: AdminUserListQueryDto) {
    return this.users.list(query);
  }

  @Get('users/:id')
  @Requires('user:get-by-id')
  @ApiOperation({ summary: 'Foydalanuvchi profili, rollari va faolligi' })
  getUser(@Param('id', ParseIntPipe) id: number) {
    return this.users.detail(id);
  }

  @Post('users')
  @Requires('user:create')
  @ApiOperation({ summary: 'Foydalanuvchi yoki administrator yaratish' })
  createUser(@Body() payload: AdminUserCreateDto, @Req() request: AuthenticatedRequest) {
    return this.users.create(payload, getRequestContext(request));
  }

  @Patch('users/:id')
  @Requires('user:update')
  @ApiOperation({ summary: 'Foydalanuvchi ma’lumotlarini tahrirlash' })
  updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() payload: AdminUserUpdateDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.users.update(id, payload, getRequestContext(request));
  }

  @Patch('users/:id/status')
  @Requires('user:update-status')
  @ApiOperation({ summary: 'Faollashtirish, o‘chirish, bloklash yoki tiklash' })
  setStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() payload: UserStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.users.setStatus(id, payload.status, payload.reason, getRequestContext(request));
  }

  @Post('users/:id/sign-out')
  @Requires('user:update-status')
  @HttpCode(204)
  @ApiOperation({ summary: 'Foydalanuvchini barcha qurilmalardan chiqarish' })
  signOutEverywhere(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.users.signOutEverywhere(id, getRequestContext(request));
  }

  @Post('users/:id/unlock')
  @Requires('user:update-status')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ko‘p xato urinishdan keyingi qulfni ochish' })
  unlock(@Param('id', ParseIntPipe) id: number, @Req() request: AuthenticatedRequest) {
    return this.users.unlock(id, getRequestContext(request));
  }

  @Put('users/:id/roles')
  @Requires('user:assign-role')
  @ApiOperation({ summary: 'Foydalanuvchi rollarini to‘liq almashtirish' })
  setRoles(
    @Param('id', ParseIntPipe) id: number,
    @Body() payload: UserRolesDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.users.setRoles(id, payload.roleIds, getRequestContext(request));
  }

  @Delete('users/:id')
  @Requires('user:delete')
  @HttpCode(204)
  @ApiOperation({ summary: 'Foydalanuvchini o‘chirish' })
  async deleteUser(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    await this.users.delete(id, getRequestContext(request));
  }

  @Get('administrators')
  @Requires('user:get-all')
  @ApiOperation({ summary: 'Administratorlar va ularning faolligi' })
  async listAdministrators(@Query() query: AdminUserListQueryDto) {
    const page = await this.users.list(query, { administratorsOnly: true });
    const ids = page.items.map((user) => user.id);
    const activity: { actorId: number; actions: string; lastActivityAt: Date | null }[] =
      ids.length === 0
        ? []
        : await AuditLog.createQueryBuilder('log')
            .select('log.actorId', 'actorId')
            .addSelect(
              "COUNT(*) FILTER (WHERE log.createdAt >= now() - interval '30 days')",
              'actions',
            )
            .addSelect('MAX(log.createdAt)', 'lastActivityAt')
            .where({ actorId: In(ids) })
            .groupBy('log.actorId')
            .getRawMany();
    const byActor = new Map(activity.map((row) => [Number(row.actorId), row]));
    return {
      ...page,
      items: page.items.map((user) => ({
        ...user,
        actionsLast30d: Number(byActor.get(user.id)?.actions ?? 0),
        lastActivityAt: byActor.get(user.id)?.lastActivityAt ?? null,
      })),
    };
  }

  @Get('roles')
  @Requires('role:get-all')
  @ApiOperation({ summary: 'Rollar, foydalanuvchi va ruxsat sonlari bilan' })
  async listRoles() {
    const rows: { id: number; title: string; description: string | null; users: string; permissions: string }[] =
      await Role.createQueryBuilder('role')
        .select(['role.id AS id', 'role.title AS title', 'role.description AS description'])
        .addSelect('(SELECT COUNT(*) FROM user_roles ur WHERE ur.role_id = role.id)', 'users')
        .addSelect('(SELECT COUNT(*) FROM role_permissions rp WHERE rp.role_id = role.id)', 'permissions')
        .orderBy('role.title', 'ASC')
        .getRawMany();
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      users: Number(row.users),
      permissions: Number(row.permissions),
      isSuperAdmin: isSuperAdminRoleTitle(row.title),
      isAdministrator: isAdministratorRoleTitle(row.title),
    }));
  }

  @Get('audit-logs')
  @Requires('audit-log:get-all')
  @ApiOperation({ summary: 'Audit jurnali' })
  async listAuditLogs(@Query() query: AuditLogQueryDto) {
    const pageSize = query.pageSize ?? (await this.settings.get('platform')).defaultPageSize;
    return this.audit.list({ ...toAuditFilters(query), page: query.page ?? 1, pageSize });
  }

  @Get('audit-logs/export')
  @Requires('audit-log:get-all', 'admin:manage')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiOperation({ summary: 'Audit jurnalini CSV qilib yuklab olish (Super Admin)' })
  async exportAuditLogs(@Query() query: AuditLogQueryDto, @Req() request: AuthenticatedRequest) {
    const csv = await this.audit.exportCsv(toAuditFilters(query));
    await this.audit.record({ action: AuditAction.auditExport, context: getRequestContext(request) });
    return csv;
  }

  @Get('audit-logs/actions')
  @Requires('audit-log:get-all')
  @ApiOperation({ summary: 'Audit jurnalidagi amallar ro‘yxati' })
  listAuditActions() {
    return this.audit.listActions();
  }

  @Get('settings')
  @Requires('setting:get-all')
  @ApiOperation({ summary: 'Tizim sozlamalari' })
  async getSettings() {
    const [values, meta] = await Promise.all([this.settings.getAll(), this.settings.getMeta()]);
    const updaterIds = [
      ...new Set(Object.values(meta).map((m) => m.updatedBy).filter((id): id is number => id !== null)),
    ];
    const updaters = updaterIds.length
      ? await User.find({ where: { id: In(updaterIds) }, select: { id: true, username: true } })
      : [];
    const names = new Map(updaters.map((u) => [u.id, u.username]));
    return {
      values,
      meta: Object.fromEntries(
        Object.entries(meta).map(([section, m]) => [
          section,
          { updatedAt: m.updatedAt, updatedBy: m.updatedBy ? names.get(m.updatedBy) ?? null : null },
        ]),
      ),
    };
  }

  @Patch('settings/:section')
  @Requires('setting:update')
  @ApiOperation({ summary: 'Tizim sozlamalari bo‘limini yangilash (faqat Super Admin)' })
  async updateSettings(
    @Param('section') section: string,
    @Body() payload: Record<string, unknown>,
    @Req() request: AuthenticatedRequest,
  ) {
    const context = getRequestContext(request);
    await this.policy.assertSuperAdmin(
      requireActorId(context),
      'Only a Super Admin can change system settings.',
    );
    const { previous, next } = await this.settings.update(section, payload, requireActorId(context));
    const changes = Object.keys(next).filter(
      (key) =>
        JSON.stringify((previous as unknown as Record<string, unknown>)[key]) !==
        JSON.stringify((next as unknown as Record<string, unknown>)[key]),
    );
    await this.audit.record({
      action: AuditAction.settingsUpdate,
      context,
      targetType: 'settings',
      targetId: section,
      targetLabel: section,
      metadata: {
        changes: Object.fromEntries(
          changes.map((key) => [
            key,
            {
              from: (previous as unknown as Record<string, unknown>)[key],
              to: (next as unknown as Record<string, unknown>)[key],
            },
          ]),
        ),
      },
    });
    return next;
  }
}
