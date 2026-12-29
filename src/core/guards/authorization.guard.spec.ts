import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission } from '../../features/auth/entities/permission.entity';
import { UserPermission } from '../../features/auth/entities/user-permission.entity';
import { AuthorizationGuard } from './authorization.guard';
import { UserRole } from '../../features/auth/entities/user-role.entity';
import { fakeServices } from '../../../test/admin-fakes';
import { Requires, RequiresKey } from '../decorators/requires.decorator';

describe('AuthorizationGuard', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('loads required permissions and caches them for the user', async () => {
    const request = { user: { id: 7 } };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as ExecutionContext;
    const getAllAndMerge = jest.fn().mockReturnValue(['user:get-all']);
    const reflector = { getAllAndMerge } as Reflector;
    const { cache, access, settingsService } = fakeServices({
      'status:7': 'active', 'signed-out:7': 0,
    });
    const permission = Object.assign(new Permission(), {
      resource: 'user',
      action: 'get-all',
    });
    jest.spyOn(Permission, 'find').mockResolvedValue([permission]);
    jest.spyOn(UserRole, 'find').mockResolvedValue([]);
    jest.spyOn(UserPermission, 'find').mockResolvedValue([]);
    const guard = new AuthorizationGuard(
      reflector,
      access,
      settingsService,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(cache.set).toHaveBeenCalledWith(
      'permissions:7',
      new Set(['user:get-all']),
    );
    expect(getAllAndMerge).toHaveBeenCalledWith(RequiresKey, [
      context.getHandler(),
      context.getClass(),
    ]);
  });

  it('denies a permission absent from the cached permissions', async () => {
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 7 } }),
      }),
    } as ExecutionContext;
    const reflector = {
      getAllAndMerge: jest.fn().mockReturnValue(['user:delete']),
    } as Reflector;
    const permissionFind = jest.spyOn(Permission, 'find').mockResolvedValue([]);
    const { access, settingsService } = fakeServices({
      'status:7': 'active', 'signed-out:7': 0,
      'permissions:7': new Set(['user:get-all']),
    });
    const guard = new AuthorizationGuard(
      reflector,
      access,
      settingsService,
    );

    await expect(guard.canActivate(context)).resolves.toBe(false);
    expect(permissionFind).not.toHaveBeenCalled();
  });

  it('applies explicit user permission denials over role permissions', async () => {
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 7 } }),
      }),
    } as ExecutionContext;
    const reflector = {
      getAllAndMerge: jest.fn().mockReturnValue(['user:get-all']),
    } as Reflector;
    jest.spyOn(Permission, 'find').mockResolvedValue([
      Object.assign(new Permission(), {
        resource: 'user',
        action: 'get-all',
      }),
    ]);
    jest.spyOn(UserRole, 'find').mockResolvedValue([]);
    jest.spyOn(UserPermission, 'find').mockResolvedValue([
      Object.assign(new UserPermission(), {
        isAllowed: false,
        permission: Object.assign(new Permission(), {
          resource: 'user',
          action: 'get-all',
        }),
      }),
    ]);
    const { cache, access, settingsService } = fakeServices({
      'status:7': 'active', 'signed-out:7': 0,
    });
    const guard = new AuthorizationGuard(
      reflector,
      access,
      settingsService,
    );

    await expect(guard.canActivate(context)).resolves.toBe(false);
    expect(cache.set).toHaveBeenCalledWith('permissions:7', new Set());
  });

  function check(
    required: string[],
    cached: Record<string, unknown>,
    platform: object = {},
  ) {
    const { access, settingsService } = fakeServices(cached, { platform });
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user: { id: 7 } }) }),
    } as unknown as ExecutionContext;
    const reflector = {
      getAllAndMerge: jest.fn().mockReturnValue(required),
    } as unknown as Reflector;
    return new AuthorizationGuard(reflector, access, settingsService).canActivate(context);
  }

  it('lets a Super Admin through any permission check', async () => {
    await expect(
      check(['anything:at-all'], {
        'status:7': 'active', 'signed-out:7': 0,
        'permissions:7': new Set(['*']),
      }),
    ).resolves.toBe(true);
  });

  it.each([
    ['suspended', 403],
    ['inactive', 403],
    ['missing', 401],
  ])('rejects a valid token when the account is %s', async (status, code) => {
    await expect(
      check([], { 'status:7': status, 'permissions:7': new Set(['*']) }),
    ).rejects.toMatchObject({ status: code });
  });

  it.each([
    ['made before the sign-out', { id: 7, at: 999 }, false],
    ['made after it', { id: 7, at: 1000 }, true],
    ['old and without milliseconds', { id: 7, iat: 0 }, false],
  ])('checks a sign-in %s', async (_name, user, isAllowed) => {
    const { access, settingsService } = fakeServices({
      'status:7': 'active',
      'permissions:7': new Set(),
      'signed-out:7': 1000,
    });
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
    const reflector = { getAllAndMerge: () => [] } as unknown as Reflector;
    const result = new AuthorizationGuard(reflector, access, settingsService).canActivate(context);
    if (isAllowed) await expect(result).resolves.toBe(true);
    else await expect(result).rejects.toMatchObject({ status: 401 });
  });

  it('allows only Super Admins during maintenance', async () => {
    const on = { maintenanceMode: true };
    await expect(
      check([], { 'status:7': 'active', 'signed-out:7': 0, 'permissions:7': new Set() }, on),
    ).rejects.toMatchObject({ status: 503 });
    await expect(
      check([], { 'status:7': 'active', 'signed-out:7': 0, 'permissions:7': new Set(['*']) }, on),
    ).resolves.toBe(true);
  });

  it('needs every permission when a route lists several', async () => {
    class Controller {
      @Requires('word:get-by-id', 'meaning:get-all')
      details() {}
    }
    const context = {
      getHandler: () => Controller.prototype.details,
      getClass: () => Controller,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 7 } }),
      }),
    } as unknown as ExecutionContext;
    const guardFor = (permissions: string[]) => {
      const { access, settingsService } = fakeServices({
        'status:7': 'active', 'signed-out:7': 0,
        'permissions:7': new Set(permissions),
      });
      return new AuthorizationGuard(new Reflector(), access, settingsService);
    };

    await expect(
      guardFor(['word:get-by-id']).canActivate(context),
    ).resolves.toBe(false);
    await expect(
      guardFor(['word:get-by-id', 'meaning:get-all']).canActivate(context),
    ).resolves.toBe(true);
  });
});
