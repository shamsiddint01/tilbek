import { fakeServices } from '../../../test/admin-fakes';
import { RolePermission } from '../auth/entities/role-permission.entity';
import { Role } from '../auth/entities/role.entity';
import { UserRole } from '../auth/entities/user-role.entity';

const actorId = 2;
const targetId = 7;
const staff = ['user:update', 'user:assign-role', 'word:delete'];

function setup(actor: string[], target: string[] = []) {
  const { policy } = fakeServices({
    [`permissions:${actorId}`]: new Set(actor),
    [`permissions:${targetId}`]: new Set(target),
  });
  const repository = { find: jest.fn().mockResolvedValue([]) };
  jest
    .spyOn(UserRole, 'getRepository')
    .mockReturnValue({ manager: { getRepository: () => repository } } as never);
  return policy;
}

function roleWith(...keys: string[]) {
  jest.spyOn(RolePermission, 'find').mockResolvedValue(
    keys.map((key) => {
      const [resource, action] = key.split(':');
      return { permission: { resource, action } } as RolePermission;
    }),
  );
  return [Object.assign(new Role(), { id: 9, title: 'Custom' })];
}

describe('AdminPolicyService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('refuses a role that holds more than the actor', async () => {
    const policy = setup(staff);
    for (const key of ['admin:manage', 'setting:update', 'audit-log:get-all', 'word:update']) {
      await expect(policy.assertCanChangeRoles(actorId, roleWith(key))).rejects.toMatchObject({
        status: 403,
      });
    }
  });

  it('allows a role within the actor’s own permissions, and any learner role', async () => {
    const policy = setup(staff);
    await expect(
      policy.assertCanChangeRoles(actorId, roleWith('word:delete', 'word-list:create', 'word:get-all')),
    ).resolves.toBeUndefined();
  });

  it('lets a Super Admin assign every role', async () => {
    await expect(
      setup(['*']).assertCanChangeRoles(actorId, roleWith('admin:manage')),
    ).resolves.toBeUndefined();
  });

  it('refuses to manage an account that holds more than the actor', async () => {
    await expect(
      setup(staff, ['admin:manage']).assertCanManageAccount(actorId, targetId),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('allows managing a learner and an equal', async () => {
    await expect(
      setup(staff, ['learning-progress:create', 'word:get-all', 'word:delete']).assertCanManageAccount(
        actorId,
        targetId,
      ),
    ).resolves.toBeDefined();
  });
});
