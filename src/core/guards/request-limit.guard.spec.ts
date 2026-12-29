import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerStorageService } from '@nestjs/throttler';
import {
  anonymousPerMinute,
  DailyLimit,
  RequestLimitGuard,
  signedInPerMinute,
} from './request-limit.guard';

describe('RequestLimitGuard', () => {
  const storage = new ThrottlerStorageService();
  const guard = new RequestLimitGuard(new Reflector(), storage);
  const set = jest.fn();
  class Routes {
    open() {}
    @DailyLimit(2)
    register() {}
  }

  const call = (ip: string, userId?: number, handler: () => void = Routes.prototype.open) =>
    guard.canActivate({
      getClass: () => Routes,
      getHandler: () => handler,
      switchToHttp: () => ({
        getRequest: () => ({ ip, user: userId ? { id: userId } : undefined }),
        getResponse: () => ({ set }),
      }),
    } as unknown as ExecutionContext);

  afterAll(() => storage.onApplicationShutdown());

  it('counts each signed-in person apart, also behind one address', async () => {
    for (let index = 0; index < signedInPerMinute; index += 1) await call('1.1.1.1', 1);
    await expect(call('1.1.1.1', 1)).rejects.toMatchObject({ status: 429 });
    expect(set).toHaveBeenCalledWith('Retry-After', expect.any(String));
    await expect(call('2.2.2.2', 1)).rejects.toMatchObject({ status: 429 });
    await expect(call('1.1.1.1', 2)).resolves.toBe(true);
  });

  it('counts visitors by address', async () => {
    for (let index = 0; index < anonymousPerMinute; index += 1) await call('3.3.3.3');
    await expect(call('3.3.3.3')).rejects.toMatchObject({ status: 429 });
    await expect(call('4.4.4.4')).resolves.toBe(true);
  });

  it('keeps the daily limit of a route', async () => {
    const register = Routes.prototype.register;
    await call('5.5.5.5', undefined, register);
    await call('5.5.5.5', undefined, register);
    await expect(call('5.5.5.5', undefined, register)).rejects.toMatchObject({ status: 429 });
    await expect(call('5.5.5.5')).resolves.toBe(true);
  });
});
