import { DataSource } from 'typeorm';
import { fakeServices } from '../../../test/admin-fakes';
import { LoginLockService } from './login-lock.service';

function setup(counts: object, security: object = {}) {
  const { audit, auditService, settingsService } = fakeServices({}, { security });
  const query = jest.fn().mockResolvedValue([counts]);
  const lock = new LoginLockService({ query } as unknown as DataSource, settingsService, auditService);
  return { audit, lock, query };
}

describe('LoginLockService', () => {
  it.each([
    ['few failures', { here: 4, total: 24, isKnown: false }, null],
    ['many from this address', { here: 5, total: 5, isKnown: true }, 15],
    ['very many in total, new address', { here: 0, total: 25, isKnown: false }, 15],
    ['very many in total, address of the owner', { here: 0, total: 25, isKnown: true }, null],
  ])('%s', async (_name, counts, expected) => {
    await expect(setup(counts).lock.getLock('ada', '1.1.1.1')).resolves.toBe(expected);
  });

  it('can be switched off', async () => {
    const { lock, query } = setup({ here: 99, total: 99 }, { maxFailedLoginAttempts: 0 });
    await expect(lock.getLock('ada', null)).resolves.toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it('runs attempts on one name in turn, also after a failure', async () => {
    const { lock } = setup({});
    const steps: string[] = [];
    const attempt = (name: string, fails = false) => async () => {
      steps.push(`${name} starts`);
      await new Promise((resolve) => setTimeout(resolve, 2));
      steps.push(`${name} ends`);
      if (fails) throw new Error(name);
    };
    await Promise.allSettled([
      lock.inTurn('Ada', attempt('first', true)),
      lock.inTurn('ada', attempt('second')),
    ]);
    expect(steps).toEqual(['first starts', 'first ends', 'second starts', 'second ends']);
  });

  it('writes a refused attempt down only once', async () => {
    const context = { actorId: null, ipAddress: '1.1.1.1', userAgent: null };
    const { audit, lock, query } = setup({});
    await lock.recordBlocked('ada', context, {});
    expect(audit.record).not.toHaveBeenCalled();
    query.mockResolvedValue([]);
    await lock.recordBlocked('ada', context, {});
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
