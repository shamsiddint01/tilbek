import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { AuditLog } from './entities/audit-log.entity';
import { AdminUsersService } from './admin-users.service';
import { SettingsService } from './settings.service';
import { AuditAction } from './audit-actions';

export interface AdminNotification {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  link?: string;
}

const toInt = (value: unknown) => Number(value ?? 0);

/** Dashboard figures, all computed from live database rows. */
@Injectable()
export class AdminOverviewService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly users: AdminUsersService,
    private readonly settings: SettingsService,
  ) {}

  async getOverview() {
    const [totals] = await this.dataSource.query(`
      SELECT
        COUNT(*)                                                    AS "totalUsers",
        COUNT(*) FILTER (WHERE status = 'active')                   AS "activeUsers",
        COUNT(*) FILTER (WHERE status = 'inactive')                 AS "inactiveUsers",
        COUNT(*) FILTER (WHERE status = 'suspended')                AS "suspendedUsers",
        COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')  AS "newUsers7d",
        COUNT(*) FILTER (WHERE created_at >= now() - interval '30 days') AS "newUsers30d",
        COUNT(*) FILTER (WHERE last_login_at >= now() - interval '7 days') AS "activeLast7d"
      FROM users
    `);
    const [admins] = await this.dataSource.query(`
      SELECT
        COUNT(DISTINCT ur.user_id) AS "administrators",
        COUNT(DISTINCT ur.user_id) FILTER (WHERE LOWER(r.title) = 'super admin') AS "superAdmins"
      FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE LOWER(r.title) IN ('super admin', 'administrator')
    `);
    const [security] = await this.dataSource.query(
      `
      SELECT
        COUNT(*) FILTER (WHERE action = $1) AS "logins24h",
        COUNT(*) FILTER (WHERE action = $2) AS "failedLogins24h",
        COUNT(*) FILTER (WHERE action = $3) AS "blockedLogins24h",
        COUNT(*)                            AS "events24h"
      FROM audit_logs WHERE created_at >= now() - interval '24 hours'
    `,
      [AuditAction.loginSuccess, AuditAction.loginFailure, AuditAction.loginBlocked],
    );

    const growth: { day: string; registrations: string; total: string }[] =
      await this.dataSource.query(`
        WITH days AS (
          SELECT generate_series(current_date - 29, current_date, interval '1 day')::date AS day
        )
        SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
               COUNT(u.id) AS registrations,
               (SELECT COUNT(*) FROM users u2 WHERE u2.created_at::date <= d.day) AS total
        FROM days d
        LEFT JOIN users u ON u.created_at::date = d.day
        GROUP BY d.day ORDER BY d.day
      `);
    const activity: { day: string; succeeded: string; failed: string }[] =
      await this.dataSource.query(`
        WITH days AS (
          SELECT generate_series(current_date - 13, current_date, interval '1 day')::date AS day
        )
        SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
               COUNT(a.id) FILTER (WHERE a.success)     AS succeeded,
               COUNT(a.id) FILTER (WHERE NOT a.success) AS failed
        FROM days d
        LEFT JOIN audit_logs a ON a.created_at::date = d.day
        GROUP BY d.day ORDER BY d.day
      `);
    const roleBreakdown: { id: number; title: string; users: string }[] =
      await this.dataSource.query(`
        SELECT r.id, r.title, COUNT(ur.user_id) AS users
        FROM roles r LEFT JOIN user_roles ur ON ur.role_id = r.id
        GROUP BY r.id, r.title ORDER BY COUNT(ur.user_id) DESC, r.title
      `);

    const recentUsers = await User.find({
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 6,
      relations: { roles: { role: true } },
    });
    const recentActivity = await AuditLog.find({
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 8,
    });

    const stats = {
      totalUsers: toInt(totals.totalUsers),
      activeUsers: toInt(totals.activeUsers),
      inactiveUsers: toInt(totals.inactiveUsers),
      suspendedUsers: toInt(totals.suspendedUsers),
      newUsers7d: toInt(totals.newUsers7d),
      newUsers30d: toInt(totals.newUsers30d),
      activeLast7d: toInt(totals.activeLast7d),
      administrators: toInt(admins.administrators),
      superAdmins: toInt(admins.superAdmins),
      logins24h: toInt(security.logins24h),
      failedLogins24h: toInt(security.failedLogins24h),
      blockedLogins24h: toInt(security.blockedLogins24h),
      events24h: toInt(security.events24h),
    };

    return {
      stats,
      // BlackPearl has no payment or order tables, so these are reported as
      // not applicable instead of being invented.
      commerce: { applicable: false, transactions: null, revenue: null },
      userGrowth: growth.map((row) => ({
        day: row.day,
        registrations: toInt(row.registrations),
        total: toInt(row.total),
      })),
      activity: activity.map((row) => ({
        day: row.day,
        succeeded: toInt(row.succeeded),
        failed: toInt(row.failed),
      })),
      roleBreakdown: roleBreakdown.map((row) => ({
        id: row.id,
        title: row.title,
        users: toInt(row.users),
      })),
      recentRegistrations: recentUsers.map((user) => this.users.toView(user)),
      recentActivity,
      notifications: await this.buildNotifications(stats),
      generatedAt: new Date(),
    };
  }

  private async buildNotifications(stats: {
    failedLogins24h: number;
    blockedLogins24h: number;
    suspendedUsers: number;
    inactiveUsers: number;
    newUsers7d: number;
    superAdmins: number;
  }): Promise<AdminNotification[]> {
    const { notifications, platform, registration } = await this.settings.getAll();
    const items: AdminNotification[] = [];

    if (platform.maintenanceMode) {
      items.push({
        id: 'maintenance',
        severity: 'critical',
        title: 'maintenance',
        message: platform.maintenanceMessage,
        link: '/settings',
      });
    }
    if (stats.superAdmins <= 1) {
      items.push({
        id: 'single-super-admin',
        severity: 'warning',
        title: 'singleSuperAdmin',
        message: String(stats.superAdmins),
        link: '/administrators',
      });
    }
    if (stats.failedLogins24h >= notifications.failedLoginAlertThreshold) {
      items.push({
        id: 'failed-logins',
        severity: stats.blockedLogins24h > 0 ? 'critical' : 'warning',
        title: 'failedLogins',
        message: String(stats.failedLogins24h),
        link: '/audit-logs?action=auth.login.failure',
      });
    }
    if (notifications.notifySuspensions && stats.suspendedUsers > 0) {
      items.push({
        id: 'suspended-users',
        severity: 'info',
        title: 'suspendedUsers',
        message: String(stats.suspendedUsers),
        link: '/users?status=suspended',
      });
    }
    if (
      notifications.notifyPendingApprovals &&
      registration.requireApproval &&
      stats.inactiveUsers > 0
    ) {
      items.push({
        id: 'pending-approvals',
        severity: 'info',
        title: 'pendingApprovals',
        message: String(stats.inactiveUsers),
        link: '/users?status=inactive',
      });
    }
    if (notifications.notifyNewRegistrations && stats.newUsers7d > 0) {
      items.push({
        id: 'new-registrations',
        severity: 'info',
        title: 'newRegistrations',
        message: String(stats.newUsers7d),
        link: '/users?sort=createdAt',
      });
    }
    return items;
  }
}
