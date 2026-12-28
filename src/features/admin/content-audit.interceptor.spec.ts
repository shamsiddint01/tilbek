import { ConflictException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import type { DataSource } from 'typeorm';
import { RequiresKey } from '../../core/decorators/requires.decorator';
import type { AuditLogService } from './audit-log.service';
import { ContentAuditInterceptor } from './content-audit.interceptor';

const word = { id: 3, value: 'book' };
const translation = (value: string) => ({
  id: 9, value, notes: null, position: 0, word,
  meaning: { shortValue: null, value: 'printed pages' },
});

function setup(permission: string | string[], rows: unknown[], params = {}) {
  const handler = () => undefined;
  Reflect.defineMetadata(RequiresKey, permission, handler);
  const record = jest.fn(async (_entry: unknown) => undefined);
  const findOne = jest.fn(async () => {
    const row = rows.shift();
    if (row instanceof Error) throw row;
    return row ?? null;
  });
  const interceptor = new ContentAuditInterceptor(
    new Reflector(),
    { getRepository: () => ({ findOne }) } as unknown as DataSource,
    { record } as unknown as AuditLogService,
  );
  const context = {
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ params, headers: {}, user: { id: 2 }, ip: '::1' }),
    }),
  } as unknown as ExecutionContext;
  return {
    findOne,
    record,
    run: (result?: unknown) =>
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () =>
            result instanceof Error ? throwError(() => result) : of(result),
        }),
      ),
  };
}

describe('ContentAuditInterceptor', () => {
  it('files new content under its word', async () => {
    const { record, run } = setup('translation:create', [translation('kitob')]);
    await expect(run({ id: 9 })).resolves.toEqual({ id: 9 });
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'translation.create',
        context: expect.objectContaining({ actorId: 2 }),
        targetType: 'word',
        targetId: 3,
        targetLabel: 'book',
        metadata: { translation: 'kitob', meaning: 'printed pages' },
      }),
    );
  });

  it('records only what an update changed', async () => {
    const { record, run } = setup(
      'translation:update',
      [translation('kitop'), translation('kitob')],
      { id: '9' },
    );
    await run({ id: 9 });
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { changes: { translation: { from: 'kitop', to: 'kitob' } } },
      }),
    );
  });

  it('skips an update that changed nothing', async () => {
    const { record, run } = setup(
      'translation:update',
      [translation('kitob'), translation('kitob')],
      { id: '9' },
    );
    await run({ id: 9 });
    expect(record).not.toHaveBeenCalled();
  });

  it('keeps the content of what was deleted', async () => {
    const { record, run } = setup('translation:delete', [translation('kitob')], {
      id: '9',
    });
    await run();
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'translation.delete',
        metadata: { translation: 'kitob', meaning: 'printed pages' },
      }),
    );
  });

  it('records nothing when the change is refused', async () => {
    const { record, run } = setup('translation:delete', [translation('kitob')], {
      id: '9',
    });
    await expect(run(new ConflictException())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(record).not.toHaveBeenCalled();
  });

  it('does not stop a change when the lookup fails', async () => {
    const { record, run } = setup('translation:delete', [new Error('down')], {
      id: '9',
    });
    await run();
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ targetType: 'translation', targetId: '9' }),
    );
  });

  it('ignores reading, other resources and invalid ids', async () => {
    const reading = setup(['word:get-all', 'translation:get-all'], []);
    await reading.run([]);
    const user = setup('user:update', [], { id: '1' });
    await user.run({});
    const invalid = setup('word:delete', [], { id: 'abc' });
    await expect(invalid.run(new Error('400'))).rejects.toThrow('400');
    for (const item of [reading, user, invalid]) {
      expect(item.findOne).not.toHaveBeenCalled();
      expect(item.record).not.toHaveBeenCalled();
    }
  });
});
