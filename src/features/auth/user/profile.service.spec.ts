import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { fakeServices } from '../../../../test/admin-fakes';
import { AdminUsersService } from '../../admin/admin-users.service';
import { User } from '../entities/user.entity';
import { hashPassword, verifyPassword } from './password';
import { ProfileService } from './profile.service';

const context = { actorId: 7, ipAddress: null, userAgent: null };

async function setup(...args: Parameters<typeof fakeServices>) {
  const services = fakeServices(...args);
  const user = Object.assign(new User(), {
    id: 7,
    username: 'ada',
    firstName: 'Ada',
    lastName: 'Lovelace',
    phoneNumber: '+998900000000',
    password: await hashPassword('old-password'),
    lastLoginAt: null,
  });
  const find = jest.spyOn(User, 'findOneBy').mockResolvedValue(user);
  const update = jest.spyOn(User, 'update').mockResolvedValue({} as never);
  const users = new AdminUsersService(
    {} as DataSource,
    services.access,
    services.policy,
    services.auditService,
    services.settingsService,
  );
  const signAsync = jest.fn().mockResolvedValue('new-token');
  const service = new ProfileService(
    users,
    services.auditService,
    services.settingsService,
    services.access,
    { signAsync } as unknown as JwtService,
    services.loginLockService,
  );
  return { ...services, find, service, update };
}

describe('ProfileService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows the signed-in person without the password', async () => {
    const { find, service } = await setup();
    const profile = await service.get(context);
    expect(find).toHaveBeenCalledWith({ id: 7 });
    expect(profile).toMatchObject({ username: 'ada', firstName: 'Ada' });
    expect(profile.minPasswordLength).toEqual(expect.any(Number));
    expect(profile).not.toHaveProperty('password');
  });

  it('refuses a request without a sign-in', async () => {
    const { service, update } = await setup();
    const nobody = { ...context, actorId: null };
    await expect(service.get(nobody)).rejects.toMatchObject({ status: 401 });
    await expect(service.update({ firstName: 'Eve' }, nobody)).rejects.toMatchObject({ status: 401 });
    expect(update).not.toHaveBeenCalled();
  });

  it('saves only changed fields and logs their names, not their values', async () => {
    const { audit, service, update } = await setup();
    const profile = await service.update(
      { firstName: 'Augusta', lastName: 'Lovelace', phoneNumber: null as never },
      context,
    );
    expect(update).toHaveBeenCalledWith({ id: 7 }, { firstName: 'Augusta' });
    expect(profile.firstName).toBe('Augusta');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.update', metadata: { changedFields: ['firstName'] } }),
    );
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain('Augusta');
  });

  it('ignores fields that are not the person’s to change', async () => {
    const { service, update } = await setup();
    await service.update({ username: 'root', status: 'active', password: 'x' } as never, context);
    expect(update).not.toHaveBeenCalled();
  });

  it('changes the password when the current one is right', async () => {
    const { audit, cache, service, update } = await setup();
    const result = await service.changePassword(
      { currentPassword: 'old-password', newPassword: 'a-new-password' },
      context,
    );
    const saved = update.mock.calls[0][1] as { password: string; signedOutAt: Date };
    // Other sessions end; this one goes on with the new token.
    expect(saved.signedOutAt).toBeInstanceOf(Date);
    expect(cache.del).toHaveBeenCalledWith('signed-out:7');
    expect(result).toEqual({ accessToken: 'new-token' });
    await expect(verifyPassword('a-new-password', saved.password)).resolves.toBe(true);
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain('a-new-password');
  });

  it('refuses a wrong current password with 403 and counts the attempt', async () => {
    const { audit, service, update } = await setup();
    await expect(
      service.changePassword({ currentPassword: 'guess', newPassword: 'a-new-password' }, context),
    ).rejects.toMatchObject({ status: 403 });
    expect(update).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'auth.login.failure', actorUsername: 'ada', success: false }),
    );
  });

  it('stops after too many failures, even with the right password', async () => {
    const { loginLock, service, update } = await setup();
    loginLock.getLock.mockResolvedValue(15);
    await expect(
      service.changePassword(
        { currentPassword: 'old-password', newPassword: 'a-new-password' },
        context,
      ),
    ).rejects.toMatchObject({ status: 429 });
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ['short', 'x'],
    ['unchanged', 'old-password'],
  ])('refuses a %s new password', async (_name, newPassword) => {
    const { service, update } = await setup();
    await expect(
      service.changePassword({ currentPassword: 'old-password', newPassword }, context),
    ).rejects.toMatchObject({ status: 400 });
    expect(update).not.toHaveBeenCalled();
  });
});
