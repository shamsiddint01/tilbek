import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditAction } from './audit-actions';
import { AuditLogService } from './audit-log.service';
import { RequestContext } from './request-context';
import { SettingsService } from './settings.service';

/** One account may fail this many times more in total than from one address. */
export const TOTAL_FACTOR = 5;
const KNOWN_ADDRESS_DAYS = 30;
const MAX_NAME = 64;

/**
 * Stops password guessing without letting a stranger lock the owner out:
 * each address has its own limit, and the higher limit for all addresses
 * together does not stop one the owner used recently.
 */
@Injectable()
export class LoginLockService {
  private readonly queues = new Map<string, Promise<unknown>>();

  constructor(
    private readonly dataSource: DataSource,
    private readonly settings: SettingsService,
    private readonly audit: AuditLogService,
  ) {}

  /** Runs the attempts on one name one after another, so each sees the failures before it. */
  async inTurn<T>(login: string, attempt: () => Promise<T>): Promise<T> {
    const key = login.toLowerCase();
    const previous = this.queues.get(key) ?? Promise.resolve();
    const current = previous.then(attempt, attempt);
    const settled = current.catch(() => undefined);
    this.queues.set(key, settled);
    try {
      return await current;
    } finally {
      if (this.queues.get(key) === settled) this.queues.delete(key);
    }
  }

  /** The minutes to wait, or null when the attempt may go on. */
  async getLock(login: string, ipAddress: string | null): Promise<number | null> {
    const { lockoutMinutes, maxFailedLoginAttempts } = await this.settings.get('security');
    if (maxFailedLoginAttempts === 0) return null;
    const [counts]: { here: number; total: number; isKnown: boolean }[] =
      await this.dataSource.query(
        `WITH failures AS (
           SELECT ip_address, created_at FROM audit_logs
           WHERE action = $3 AND LOWER(actor_username) = LOWER($1)
             AND created_at >= now() - make_interval(mins => $4::int)
             AND created_at > COALESCE((SELECT MAX(created_at) FROM audit_logs
               WHERE action = $5 AND LOWER(target_label) = LOWER($1)), '-infinity')
         ), success AS (
           SELECT MAX(created_at) AS at FROM audit_logs
           WHERE action = $6 AND LOWER(actor_username) = LOWER($1) AND ip_address = $2
             AND created_at >= now() - make_interval(days => $7::int)
         )
         SELECT COUNT(*) FILTER (WHERE ip_address IS NOT DISTINCT FROM $2
                  AND created_at > COALESCE((SELECT at FROM success), '-infinity'))::int AS here,
                COUNT(*)::int AS total,
                (SELECT at IS NOT NULL FROM success) AS "isKnown"
         FROM failures`,
        [
          login.slice(0, MAX_NAME),
          ipAddress,
          AuditAction.loginFailure,
          lockoutMinutes,
          AuditAction.userUnlock,
          AuditAction.loginSuccess,
          KNOWN_ADDRESS_DAYS,
        ],
      );
    const isLocked =
      counts.here >= maxFailedLoginAttempts ||
      (!counts.isKnown && counts.total >= maxFailedLoginAttempts * TOTAL_FACTOR);
    return isLocked ? lockoutMinutes : null;
  }

  /** Writes a refused attempt down once per name, address and lock time, so the log can't be flooded. */
  async recordBlocked(login: string, context: RequestContext, target: object): Promise<void> {
    const { lockoutMinutes } = await this.settings.get('security');
    const rows = await this.dataSource.query(
      `SELECT 1 FROM audit_logs
       WHERE action = $1 AND LOWER(actor_username) = LOWER($2)
         AND ip_address IS NOT DISTINCT FROM $3
         AND metadata->>'reason' = 'too_many_attempts'
         AND created_at >= now() - make_interval(mins => $4::int) LIMIT 1`,
      [AuditAction.loginBlocked, login.slice(0, MAX_NAME), context.ipAddress, lockoutMinutes],
    );
    if (rows.length > 0) return;
    await this.audit.record({
      action: AuditAction.loginBlocked,
      context,
      actorUsername: login,
      success: false,
      ...target,
      metadata: { reason: 'too_many_attempts' },
    });
  }
}
