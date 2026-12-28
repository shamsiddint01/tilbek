import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { from, mergeMap, Observable } from 'rxjs';
import { DataSource } from 'typeorm';
import { RequiresKey } from '../../core/decorators/requires.decorator';
import { ContentAuditActionName } from './audit-actions';
import { AuditLogService } from './audit-log.service';
import {
  contentKey,
  ContentResource,
  ContentSnapshot,
  isContentResource,
  loadSnapshot,
} from './content-snapshots';
import { AuthenticatedRequest, getRequestContext } from './request-context';

const isEmpty = (value: unknown) =>
  value === null || value === undefined || (Array.isArray(value) && value.length === 0);

/**
 * Writes every successful dictionary change to the audit log. The resource and
 * the operation come from the endpoint's own `@Requires("resource:operation")`,
 * so a new endpoint is covered as soon as its resource has a snapshot.
 */
@Injectable()
export class ContentAuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ContentAuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly dataSource: DataSource,
    private readonly audit: AuditLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const required = this.reflector.get<unknown>(RequiresKey, context.getHandler());
    const [resource, operation] =
      typeof required === 'string' ? required.split(':') : [];
    if (
      !resource ||
      !isContentResource(resource) ||
      (operation !== 'create' && operation !== 'update' && operation !== 'delete')
    ) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const params = contentKey(resource, 'params', request.params ?? {});
    const before =
      operation === 'create' ? Promise.resolve(null) : this.snapshot(resource, params);

    return from(before).pipe(
      mergeMap((old) =>
        next.handle().pipe(
          mergeMap(async (result: unknown) => {
            const key =
              operation === 'create'
                ? contentKey(resource, 'record', (result ?? {}) as Record<string, unknown>)
                : params;
            const current =
              operation === 'delete' ? null : await this.snapshot(resource, key);
            const metadata = this.describe(operation, old, current);
            if (metadata) {
              // An update can move content, so file it where it was found.
              const target = old ?? current;
              await this.audit.record({
                action: `${resource}.${operation}` satisfies ContentAuditActionName,
                context: getRequestContext(request),
                targetType: target?.targetType ?? resource,
                targetId: target?.targetId ?? Object.values(key ?? {}).join('/'),
                targetLabel: target?.label,
                metadata,
              });
            }
            return result;
          }),
        ),
      ),
    );
  }

  /** The metadata to store, or null when an update changed nothing. */
  private describe(
    operation: 'create' | 'update' | 'delete',
    old: ContentSnapshot | null,
    current: ContentSnapshot | null,
  ): Record<string, unknown> | null {
    if (operation !== 'update') {
      return Object.fromEntries(
        Object.entries((old ?? current)?.fields ?? {}).filter(
          ([, value]) => !isEmpty(value),
        ),
      );
    }
    if (!old || !current) return {};
    const previous = { ...old.fields, ...old.details };
    const changes = Object.entries({ ...current.fields, ...current.details })
      .filter(([name, to]) => JSON.stringify(previous[name]) !== JSON.stringify(to))
      .map(([name, to]) => [name, { from: previous[name], to }]);
    return changes.length > 0 ? { changes: Object.fromEntries(changes) } : null;
  }

  /** Never throws: a failed lookup must not stop the change itself. */
  private async snapshot(
    resource: ContentResource,
    key: Record<string, unknown> | null,
  ) {
    if (!key) return null;
    try {
      return await loadSnapshot(this.dataSource, resource, key);
    } catch (error) {
      this.logger.error(
        `Could not describe "${resource}" for the audit log`,
        error instanceof Error ? error.stack : String(error),
      );
      return null;
    }
  }
}
