import { Cache } from '@nestjs/cache-manager';
import { AccessService } from '../src/features/admin/access.service';
import { AdminPolicyService } from '../src/features/admin/admin-policy.service';
import { AuditLogService } from '../src/features/admin/audit-log.service';
import { DEFAULT_SETTINGS } from '../src/features/admin/dtos/settings.dto';
import { LoginLockService } from '../src/features/admin/login-lock.service';
import { SettingsService } from '../src/features/admin/settings.service';
import type { AuthenticatedRequest } from '../src/features/admin/request-context';

/** In-memory cache with spies, seeded with permission sets or statuses. */
export function fakeCache(initial: Record<string, unknown> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    get: jest.fn(async (key: string) => store.get(key)),
    set: jest.fn(async (key: string, value: unknown) => {
      store.set(key, value);
      return value;
    }),
    del: jest.fn(async (key: string) => store.delete(key)),
  };
}

export function fakeServices(
  initial: Record<string, unknown> = {},
  settingsPatch: Partial<Record<keyof typeof DEFAULT_SETTINGS, object>> = {},
) {
  const cache = fakeCache(initial);
  const access = new AccessService(cache as unknown as Cache);
  const policy = new AdminPolicyService(access);
  const audit = {
    record: jest.fn().mockResolvedValue(undefined),
  };
  const settings = {
    get: jest.fn(async (section: keyof typeof DEFAULT_SETTINGS) => ({
      ...DEFAULT_SETTINGS[section],
      ...settingsPatch[section],
    })),
  };
  const loginLock = {
    getLock: jest.fn().mockResolvedValue(null),
    recordBlocked: jest.fn().mockResolvedValue(undefined),
    inTurn: jest.fn((_login: string, attempt: () => Promise<unknown>) => attempt()),
  };
  return {
    loginLock,
    loginLockService: loginLock as unknown as LoginLockService,
    cache,
    access,
    policy,
    audit,
    settings,
    auditService: audit as unknown as AuditLogService,
    settingsService: settings as unknown as SettingsService,
  };
}

export const requestAs = (id: number) =>
  ({ user: { id }, headers: {}, ip: '127.0.0.1' }) as unknown as AuthenticatedRequest;
