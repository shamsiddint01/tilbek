import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditAction } from './audit-actions';
import { TOTAL_FACTOR } from './login-lock.service';
import { SettingsService } from './settings.service';

/** Changes a Super Admin should notice. */
const SENSITIVE_ACTIONS = [
  AuditAction.userRoleAssign,
  AuditAction.userRoleRemove,
  AuditAction.userPermissionAssign,
  AuditAction.userPermissionRemove,
  AuditAction.rolePermissionAssign,
  AuditAction.rolePermissionRemove,
  AuditAction.userDelete,
  AuditAction.settingsUpdate,
  AuditAction.auditExport,
];

/** Read-only figures for the Learning and Security pages. */
@Injectable()
export class InsightsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly settings: SettingsService,
  ) {}

  /** How the learners are doing, and which words need work. */
  async getLearning() {
    const [[totals], days, hardestWords, quietLearners, [gaps]] = await Promise.all([
      this.dataSource.query(`
        SELECT (SELECT COUNT(DISTINCT user_id) FROM user_word_progress)::int AS learners,
               COUNT(DISTINCT user_id)::int AS "activeLearners7d",
               COUNT(*)::int AS "reviews7d",
               ROUND(100.0 * AVG(is_correct::int))::int AS "accuracy7d"
        FROM word_reviews WHERE reviewed_at >= now() - interval '7 days'
      `),
      this.dataSource.query(`
        SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
               COUNT(r.id)::int AS reviews,
               COUNT(r.id) FILTER (WHERE r.is_correct)::int AS correct,
               COUNT(DISTINCT r.user_id)::int AS learners
        FROM generate_series(current_date - 29, current_date, interval '1 day') AS d(day)
        LEFT JOIN word_reviews r ON r.reviewed_at >= d.day AND r.reviewed_at < d.day + interval '1 day'
        GROUP BY d.day ORDER BY d.day
      `),
      this.dataSource.query(`
        SELECT w.id, w.value AS word, COUNT(*)::int AS reviews,
               ROUND(100.0 * AVG(r.is_correct::int))::int AS accuracy
        FROM word_reviews r JOIN words w ON w.id = r.word_id
        GROUP BY w.id, w.value HAVING COUNT(*) >= 3 AND NOT bool_and(r.is_correct)
        ORDER BY AVG(r.is_correct::int), COUNT(*) DESC, w.id LIMIT 10
      `),
      this.dataSource.query(`
        SELECT u.id, u.username, u.first_name AS "firstName", u.last_name AS "lastName",
               MAX(r.reviewed_at) AS "lastReviewedAt"
        FROM word_reviews r JOIN users u ON u.id = r.user_id
        WHERE u.status = 'active'
        GROUP BY u.id HAVING MAX(r.reviewed_at) < now() - interval '7 days'
        ORDER BY MAX(r.reviewed_at) DESC LIMIT 10
      `),
      this.dataSource.query(`
        SELECT
          COUNT(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM translations t WHERE t.word_id = w.id))::int AS translation,
          COUNT(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM meanings m
            WHERE m.word_id = w.id AND m.value <> ''))::int AS definition,
          COUNT(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM examples e JOIN meanings m ON m.id = e.meaning_id
            WHERE m.word_id = w.id))::int AS example,
          COUNT(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM pronunciations p WHERE p.word_id = w.id))::int AS pronunciation
        FROM words w
      `),
    ]);
    return { totals, days, hardestWords, quietLearners, gaps };
  }

  /** Who is locked out, where failed sign-ins come from, and the latest sensitive changes. */
  async getSecurity() {
    const { lockoutMinutes, maxFailedLoginAttempts } = await this.settings.get('security');
    const [locked, failedByAddress, failedByName, changes] = await Promise.all([
      // The same rule as LoginLockService: a limit for each address and a higher one in total.
      this.dataSource.query(
        `WITH failures AS (
           SELECT u.id AS user_id, a.ip_address, COUNT(*) AS total, MAX(a.created_at) AS last_at,
                  COUNT(*) FILTER (WHERE a.created_at > COALESCE((SELECT MAX(s.created_at)
                    FROM audit_logs s WHERE s.action = $5 AND s.actor_id = u.id
                      AND s.ip_address = a.ip_address), '-infinity')) AS here
           FROM audit_logs a JOIN users u ON LOWER(u.username) = LOWER(a.actor_username)
           WHERE a.action = $1 AND a.created_at >= now() - make_interval(mins => $2::int)
             AND a.created_at > COALESCE((SELECT MAX(o.created_at) FROM audit_logs o
               WHERE o.action = $3 AND LOWER(o.target_label) = LOWER(u.username)), '-infinity')
           GROUP BY u.id, a.ip_address
         )
         SELECT u.id, u.username, u.first_name AS "firstName", u.last_name AS "lastName",
                SUM(f.total)::int AS failures, MAX(f.last_at) AS "lastFailureAt",
                SUM(f.total) >= $4::int * $6::int AS "isLockedEverywhere",
                COALESCE(array_agg(f.ip_address) FILTER (WHERE f.here >= $4::int), '{}') AS addresses
         FROM failures f JOIN users u ON u.id = f.user_id
         GROUP BY u.id
         HAVING $4::int > 0 AND (MAX(f.here) >= $4::int OR SUM(f.total) >= $4::int * $6::int)
         ORDER BY MAX(f.last_at) DESC LIMIT 50`,
        [
          AuditAction.loginFailure,
          lockoutMinutes,
          AuditAction.userUnlock,
          maxFailedLoginAttempts,
          AuditAction.loginSuccess,
          TOTAL_FACTOR,
        ],
      ),
      this.dataSource.query(
        `SELECT ip_address AS "ipAddress", COUNT(*)::int AS failures,
                COUNT(DISTINCT LOWER(actor_username))::int AS names, MAX(created_at) AS "lastAt"
         FROM audit_logs
         WHERE action = $1 AND created_at >= now() - interval '7 days' AND ip_address IS NOT NULL
         GROUP BY ip_address ORDER BY COUNT(*) DESC, MAX(created_at) DESC LIMIT 10`,
        [AuditAction.loginFailure],
      ),
      this.dataSource.query(
        `SELECT f.*, EXISTS (SELECT 1 FROM users u WHERE LOWER(u.username) = LOWER(f.username)) AS "exists"
         FROM (
           SELECT MIN(actor_username) AS username, COUNT(*)::int AS failures, MAX(created_at) AS "lastAt"
           FROM audit_logs
           WHERE action = $1 AND created_at >= now() - interval '7 days' AND actor_username IS NOT NULL
           GROUP BY LOWER(actor_username)
         ) f ORDER BY f.failures DESC, f."lastAt" DESC LIMIT 10`,
        [AuditAction.loginFailure],
      ),
      this.dataSource.query(
        `SELECT id::text, action, actor_username AS "actorUsername", target_label AS "targetLabel",
                metadata, created_at AS "createdAt"
         FROM audit_logs WHERE action = ANY($1) AND success
         ORDER BY created_at DESC, id DESC LIMIT 10`,
        [SENSITIVE_ACTIONS],
      ),
    ]);
    return { lockoutMinutes, maxFailedLoginAttempts, locked, failedByAddress, failedByName, changes };
  }
}
