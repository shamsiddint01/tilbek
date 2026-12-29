import { DataSource } from 'typeorm';
import { fakeServices } from '../../../test/admin-fakes';
import { Role } from '../auth/entities/role.entity';
import { UserRole } from '../auth/entities/user-role.entity';
import { User } from '../auth/entities/user.entity';
import { AdminUsersService } from './admin-users.service';

const roles = [
  { id: 1, title: 'Learner' },
  { id: 2, title: 'Administrator' },
  { id: 3, title: 'Super Admin' },
].map((role) => Object.assign(new Role(), role));

const context = (actorId: number) => ({ actorId, ipAddress: null, userAgent: null });

/** Target user 7 currently holds `current`; actor permissions come from the cache. */
function setup(current: number[], actor: string[], otherSuperAdmins = 1) {
  const services = fakeServices({ 'permissions:2': new Set(actor), 'permissions:7': new Set() });
  const userRoles = current.map((roleId) => ({
    userId: 7,
    roleId,
    role: roles.find((role) => role.id === roleId)!,
  }));
  const builder: Record<string, jest.Mock> = {
    getCount: jest.fn().mockResolvedValue(otherSuperAdmins),
  };
  for (const method of ['innerJoin', 'where', 'andWhere']) {
    builder[method] = jest.fn(() => builder);
  }
  const repository = {
    find: jest.fn().mockResolvedValue(userRoles),
    insert: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: () => builder,
  };
  const manager = { getRepository: () => repository };
  jest.spyOn(UserRole, 'getRepository').mockReturnValue({ manager } as never);
  jest.spyOn(User, 'existsBy').mockResolvedValue(true);
  jest
    .spyOn(User, 'findOne')
    .mockResolvedValue(Object.assign(new User(), { id: 7, username: 'ada', roles: userRoles }));
  const service = new AdminUsersService(
    { transaction: (run: (m: unknown) => unknown) => run(manager) } as unknown as DataSource,
    services.access,
    services.policy,
    services.auditService,
    services.settingsService,
  );
  const assign = (ids: number[], target = 7) => {
    jest
      .spyOn(Role, 'findBy')
      .mockResolvedValue(roles.filter((role) => ids.includes(role.id)));
    return service.setRoles(target, ids, context(2));
  };
  return { ...services, repository, assign };
}

describe('AdminUsersService.setRoles', () => {
  afterEach(() => jest.restoreAllMocks());

  it('applies only the difference, audits it and clears the cache', async () => {
    const { assign, repository, audit, cache } = setup([1], ['*']);

    await assign([1, 2]);

    expect(repository.insert).toHaveBeenCalledWith([{ userId: 7, roleId: 2 }]);
    expect(repository.delete).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.role.assign', targetId: 7 }),
    );
    expect(cache.del).toHaveBeenCalledWith('permissions:7');
  });

  it('clears cached permissions after removing a role', async () => {
    const { assign, repository, cache } = setup([1], ['*']);
    await assign([]);
    expect(repository.delete).toHaveBeenCalled();
    expect(cache.del).toHaveBeenCalledWith('permissions:7');
  });

  it.each([
    ['promote someone to Super Admin', [1], [1, 3]],
    ['promote someone to Administrator', [1], [1, 2]],
    ['demote a Super Admin', [3], [1]],
    ['demote an Administrator', [2], [1]],
  ])('does not let an ordinary administrator %s', async (_name, current, next) => {
    const { assign, repository } = setup(current, ['user:assign-role']);
    await expect(assign(next)).rejects.toMatchObject({ status: 403 });
    expect(repository.insert).not.toHaveBeenCalled();
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('does not let anyone change their own roles', async () => {
    const { assign } = setup([1], ['user:assign-role', 'admin:manage']);
    await expect(assign([3], 2)).rejects.toMatchObject({ status: 403 });
  });

  it('keeps the last active Super Admin', async () => {
    const { assign, repository } = setup([3], ['*'], 0);
    await expect(assign([1])).rejects.toMatchObject({ status: 400 });
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
