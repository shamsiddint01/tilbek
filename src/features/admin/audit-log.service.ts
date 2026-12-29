import { Injectable, Logger } from '@nestjs/common';
import { Brackets } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { AuditLog } from './entities/audit-log.entity';
import { AuditActionName } from './audit-actions';
import { RequestContext } from './request-context';

export interface AuditEntry {
  action: AuditActionName;
  context: RequestContext;
  /** Overrides the actor username, e.g. the login typed on a failed sign-in. */
  actorUsername?: string | null;
  targetType?: string;
  targetId?: string | number | null;
  targetLabel?: string | null;
  success?: boolean;
  metadata?: Record<string, unknown>;
}

export interface AuditLogQuery {
  search?: string;
  action?: string;
  actorId?: number;
  targetType?: string;
  targetId?: string;
  success?: boolean;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

const SECRET_KEY_PATTERN = /pass(word)?|secret|token|authorization|cookie|hash|otp|pin/i;
/** Setting names that match the pattern but only hold policy numbers. */
const SAFE_KEYS = new Set(['minPasswordLength']);
const MAX_STRING = 500;

/** Removes anything that looks like a credential before it is persisted. */
export function sanitizeMetadata(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[truncated]';
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeMetadata(item, depth + 1));
  }
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (SECRET_KEY_PATTERN.test(key) && !SAFE_KEYS.has(key)) continue;
      if (item === undefined) continue;
      result[key] = sanitizeMetadata(item, depth + 1);
    }
    return result;
  }
  if (typeof value === 'string' && value.length > MAX_STRING) {
    return `${value.slice(0, MAX_STRING)}…`;
  }
  return value;
}

const EXPORT_LIMIT = 10_000;

/** Quotes a value. Names come from strangers, so none may start a formula. */
export function csvCell(value: string | null): string {
  if (value === null) return '';
  const safe = /^\s*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  /** Records an entry. Never throws: auditing must not break the action itself. */
  async record(entry: AuditEntry): Promise<void> {
    try {
      let actorUsername = entry.actorUsername ?? null;
      if (actorUsername === null && entry.context.actorId !== null) {
        const actor = await User.findOne({
          where: { id: entry.context.actorId },
          select: { id: true, username: true },
        });
        actorUsername = actor?.username ?? null;
      }
      await AuditLog.save(AuditLog.create({
        actorId: entry.context.actorId,
        actorUsername: actorUsername?.slice(0, 64) ?? null,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId:
          entry.targetId === undefined || entry.targetId === null
            ? null
            : String(entry.targetId).slice(0, 64),
        targetLabel: entry.targetLabel?.slice(0, 128) ?? null,
        success: entry.success ?? true,
        ipAddress: entry.context.ipAddress,
        userAgent: entry.context.userAgent,
        metadata: (sanitizeMetadata(entry.metadata ?? {}) ?? {}) as Record<
          string,
          unknown
        >,
      }));
    } catch (error) {
      this.logger.error(
        `Could not write audit log entry "${entry.action}"`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async list(query: AuditLogQuery) {
    const builder = AuditLog.createQueryBuilder('log').orderBy(
      'log.createdAt',
      'DESC',
    );
    this.applyFilters(builder, query);
    const [items, total] = await builder
      .addOrderBy('log.id', 'DESC')
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize)
      .getManyAndCount();
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  /** The same entries as a table for Excel, newest first. */
  async exportCsv(query: Omit<AuditLogQuery, 'page' | 'pageSize'>): Promise<string> {
    const { items } = await this.list({ ...query, page: 1, pageSize: EXPORT_LIMIT });
    const rows = items.map((log) => [
      log.createdAt.toISOString(),
      log.actorUsername,
      log.action,
      log.targetType,
      log.targetLabel ?? log.targetId,
      log.success ? 'success' : 'failed',
      log.ipAddress,
      Object.keys(log.metadata ?? {}).length ? JSON.stringify(log.metadata) : null,
    ]);
    const header = ['time', 'actor', 'action', 'target type', 'target', 'result', 'ip', 'details'];
    // The mark at the start makes Excel read the letters correctly.
    return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
  }

  async listActions(): Promise<string[]> {
    const rows = await AuditLog.createQueryBuilder('log')
      .select('DISTINCT log.action', 'action')
      .orderBy('action', 'ASC')
      .getRawMany<{ action: string }>();
    return rows.map((row) => row.action);
  }

  /** Recent entries where the user is either the actor or the target. */
  async listForUser(userId: number, limit: number) {
    return AuditLog.createQueryBuilder('log')
      .where(
        new Brackets((where) => {
          where
            .where('log.actorId = :userId', { userId })
            .orWhere("(log.targetType = 'user' AND log.targetId = :target)", {
              target: String(userId),
            });
        }),
      )
      .orderBy('log.createdAt', 'DESC')
      .addOrderBy('log.id', 'DESC')
      .take(limit)
      .getMany();
  }

  private applyFilters(
    builder: ReturnType<typeof AuditLog.createQueryBuilder>,
    query: AuditLogQuery,
  ) {
    if (query.action) {
      builder.andWhere('log.action = :action', { action: query.action });
    }
    if (query.actorId) {
      builder.andWhere('log.actorId = :actorId', { actorId: query.actorId });
    }
    if (query.targetType) {
      builder.andWhere('log.targetType = :targetType', {
        targetType: query.targetType,
      });
    }
    if (query.targetId) {
      builder.andWhere('log.targetId = :targetId', { targetId: query.targetId });
    }
    if (query.success !== undefined) {
      builder.andWhere('log.success = :success', { success: query.success });
    }
    if (query.from) {
      builder.andWhere('log.createdAt >= :from', { from: query.from });
    }
    if (query.to) {
      builder.andWhere('log.createdAt <= :to', { to: query.to });
    }
    const search = query.search?.trim();
    if (search) {
      builder.andWhere(
        new Brackets((where) => {
          const term = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
          where
            .where('log.actorUsername ILIKE :term', { term })
            .orWhere('log.targetLabel ILIKE :term', { term })
            .orWhere('log.action ILIKE :term', { term })
            .orWhere('log.ipAddress ILIKE :term', { term });
        }),
      );
    }
  }
}
