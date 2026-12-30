import { Role } from '../auth/entities/role.entity';
import { csvCell, sanitizeMetadata } from './audit-log.service';
import { SystemSetting } from './entities/system-setting.entity';
import { SettingsService } from './settings.service';

describe('sanitizeMetadata', () => {
  it('drops secrets at any depth', () => {
    const result = sanitizeMetadata({
      username: 'ada',
      password: 'hunter2',
      nested: { accessToken: 'abc', items: [{ passwordHash: 'x', ok: 1 }] },
    });
    expect(result).toEqual({ username: 'ada', nested: { items: [{ ok: 1 }] } });
  });

  it('keeps password policy settings, which are not secrets', () => {
    const change = { minPasswordLength: { from: 8, to: 12 } };
    expect(sanitizeMetadata(change)).toEqual(change);
  });
});

describe('csvCell', () => {
  it.each([
    ['ada', '"ada"'],
    ['say "hi"', '"say ""hi"""'],
    ['=HYPERLINK("x")', '"\'=HYPERLINK(""x"")"'],
    [' +1', '"\' +1"'],
    [null, ''],
  ])('writes %j safely', (value, expected) => expect(csvCell(value)).toBe(expected));
});

describe('SettingsService', () => {
  let save: jest.SpyInstance;
  beforeEach(() => {
    jest.spyOn(SystemSetting, 'find').mockResolvedValue([]);
    jest.spyOn(SystemSetting, 'create').mockImplementation(((value: object) => value) as never);
    save = jest.spyOn(SystemSetting, 'save').mockResolvedValue(new SystemSetting());
  });
  afterEach(() => jest.restoreAllMocks());

  it('merges a partial update and records who made it', async () => {
    const { previous, next } = await new SettingsService().update(
      'security',
      { minPasswordLength: 12 },
      5,
    );
    expect(previous).toMatchObject({ minPasswordLength: 8 });
    expect(next).toMatchObject({ minPasswordLength: 12, sessionHours: 3 });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'security', updatedBy: 5 }),
    );
  });

  it.each([
    ['security', { minPasswordLength: 2 }, 400],
    ['security', { sessionHours: 'forever' }, 400],
    ['general', { unknownKey: true }, 400],
    ['general', [], 400],
    ['nope', {}, 404],
  ])('rejects invalid input for %s: %j', async (section, patch, status) => {
    await expect(new SettingsService().update(section, patch, 5)).rejects.toMatchObject({ status });
    expect(save).not.toHaveBeenCalled();
  });

  it('ignores saved sections and fields that no longer exist', async () => {
    jest.spyOn(SystemSetting, 'find').mockResolvedValue([
      Object.assign(new SystemSetting(), { key: 'registration', value: { enabled: true } }),
      Object.assign(new SystemSetting(), {
        key: 'notifications',
        value: { notifySuspensions: false, notifyPendingApprovals: true },
      }),
    ]);
    const service = new SettingsService();
    expect(await service.getAll()).not.toHaveProperty('registration');
    expect(await service.getPublic()).not.toHaveProperty('registrationEnabled');
    const { next } = await service.update('notifications', { notifyNewRegistrations: false }, 5);
    expect(next).toEqual({
      failedLoginAlertThreshold: 5,
      notifyNewRegistrations: false,
      notifySuspensions: false,
    });
    await expect(service.update('registration', { enabled: true }, 5)).rejects.toMatchObject({
      status: 404,
    });
  });

});
