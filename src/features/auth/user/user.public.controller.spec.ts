import { JwtService } from '@nestjs/jwt';
import { fakeServices, requestAs } from '../../../../test/admin-fakes';
import { AdminUsersService } from '../../admin/admin-users.service';
import { Permission } from '../entities/permission.entity';
import { User } from '../entities/user.entity';
import { UserPermission } from '../entities/user-permission.entity';
import { UserRole } from '../entities/user-role.entity';
import { UserPublicController } from './user.public.controller';
import { verifyPassword } from './password';

function setup(...args: Parameters<typeof fakeServices>) {
  const services = fakeServices(...args);
  const signAsync = jest.fn().mockResolvedValue('access-token');
  const controller = new UserPublicController(
    { signAsync } as unknown as JwtService,
    services.access,
    {} as AdminUsersService,
    services.policy,
    services.auditService,
    services.settingsService,
    services.loginLockService,
  );
  return { ...services, signAsync, controller };
}

function mockUser(values: Partial<User> = {}) {
  const user = Object.assign(new User(), {
    id: 1,
    username: 'ada',
    password: 'legacy-password',
    status: 'active',
    lastLoginAt: null,
    ...values,
  });
  jest.spyOn(User, 'findOneBy').mockResolvedValue(user);
  jest.spyOn(User, 'save').mockResolvedValue(user);
  return user;
}

const credentials = { login: 'ada', password: 'legacy-password' };

describe('UserPublicController', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not expose passwords in user listings', async () => {
    const user = Object.assign(new User(), {
      id: 1,
      firstName: 'Ada',
      lastName: 'Lovelace',
      username: 'ada',
      password: 'stored-hash',
      status: 'active',
    });
    jest.spyOn(User, 'find').mockResolvedValue([user]);

    const result = await setup().controller.getAll();

    expect(result).toEqual([
      expect.objectContaining({
        id: 1,
        firstName: 'Ada',
        lastName: 'Lovelace',
        username: 'ada',
      }),
    ]);
    expect(result[0]).not.toHaveProperty('password');
  });

  it('keeps legacy sign-in working and upgrades its password hash', async () => {
    const user = mockUser();
    const { controller, signAsync } = setup({ 'permissions:1': new Set() });

    const result = await controller.signIn(credentials);

    expect(result.accessToken).toBe('access-token');
    expect(result.isSuperAdmin).toBe(false);
    expect(signAsync).toHaveBeenCalledWith({ id: 1, at: expect.any(Number) }, { expiresIn: '3h' });
    expect(user.lastLoginAt).toBeInstanceOf(Date);
    await expect(
      verifyPassword('legacy-password', user.password),
    ).resolves.toBe(true);
  });

  it('records a wrong password without storing it', async () => {
    mockUser();
    const { controller, audit } = setup();

    await expect(
      controller.signIn({ login: 'ada', password: 'typed-secret' }),
    ).rejects.toMatchObject({ status: 401 });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'auth.login.failure', success: false }),
    );
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain('typed-secret');
  });

  it('locks out after too many failures, even with the right password', async () => {
    mockUser();
    const { controller, loginLock, signAsync } = setup();
    loginLock.getLock.mockResolvedValue(15);

    await expect(controller.signIn(credentials)).rejects.toMatchObject({ status: 429 });
    expect(loginLock.recordBlocked).toHaveBeenCalledTimes(1);
    expect(signAsync).not.toHaveBeenCalled();
  });

  it.each(['suspended', 'inactive'])('refuses %s accounts', async (status) => {
    mockUser({ status: status as User['status'] });
    const { controller, signAsync } = setup();

    await expect(controller.signIn(credentials)).rejects.toMatchObject({ status: 403 });
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('refuses ordinary users during maintenance', async () => {
    mockUser();
    const { controller } = setup(
      { 'permissions:1': new Set() },
      { platform: { maintenanceMode: true } },
    );
    await expect(controller.signIn(credentials)).rejects.toMatchObject({ status: 503 });
  });

  function mockPermission(resource: string, action: string) {
    mockUser({ id: 7 });
    jest
      .spyOn(Permission, 'findOneBy')
      .mockResolvedValue(Object.assign(new Permission(), { id: 9, resource, action }));
    jest.spyOn(UserPermission, 'findOneBy').mockResolvedValue(null);
    jest.spyOn(UserPermission, 'create').mockImplementation(() => new UserPermission());
    jest.spyOn(UserRole, 'getRepository').mockReturnValue({
      manager: { getRepository: () => ({ find: async () => [] }) },
    } as never);
    return jest.spyOn(UserPermission, 'save').mockResolvedValue(new UserPermission());
  }

  it('invalidates cached permissions after setting a user permission override', async () => {
    mockPermission('word', 'get-all');
    const { controller, cache } = setup();

    await controller.assignPermission(7, { permissionId: 9, isAllowed: false });

    expect(cache.del).toHaveBeenCalledWith('permissions:7');
  });

  it('stops an administrator granting a permission they do not hold', async () => {
    const save = mockPermission('admin', 'manage');
    const { controller } = setup({
      'permissions:2': new Set(['user:assign-permission']),
      'permissions:7': new Set(),
    });

    await expect(
      controller.assignPermission(7, { permissionId: 9, isAllowed: true }, requestAs(2)),
    ).rejects.toMatchObject({ status: 403 });
    expect(save).not.toHaveBeenCalled();
  });
});
