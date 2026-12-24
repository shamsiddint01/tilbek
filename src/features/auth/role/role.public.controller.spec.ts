import { fakeServices, requestAs } from '../../../../test/admin-fakes';
import { Permission } from '../entities/permission.entity';
import { Role } from '../entities/role.entity';
import { RolePermission } from '../entities/role-permission.entity';
import { UserRole } from '../entities/user-role.entity';
import { RolePublicController } from './role.public.controller';

function mockRoleAndPermission(title: string, resource: string, action: string) {
  jest
    .spyOn(Role, 'findOneBy')
    .mockResolvedValue(Object.assign(new Role(), { id: 3, title }));
  jest
    .spyOn(Permission, 'findOneBy')
    .mockResolvedValue(Object.assign(new Permission(), { id: 4, resource, action }));
}

describe('RolePublicController', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('invalidates permissions for role users after assigning a permission', async () => {
    mockRoleAndPermission('Learner', 'word', 'get-all');
    jest.spyOn(RolePermission, 'existsBy').mockResolvedValue(false);
    jest
      .spyOn(RolePermission, 'create')
      .mockImplementation(() => new RolePermission());
    jest.spyOn(RolePermission, 'save').mockResolvedValue(new RolePermission());
    jest
      .spyOn(UserRole, 'findBy')
      .mockResolvedValue([
        Object.assign(new UserRole(), { userId: 7 }),
        Object.assign(new UserRole(), { userId: 8 }),
      ]);
    const { cache, access, policy, auditService } = fakeServices();
    const controller = new RolePublicController(access, policy, auditService);

    await controller.assignPermission(3, { permissionId: 4 });

    expect(cache.del).toHaveBeenCalledWith('permissions:7');
    expect(cache.del).toHaveBeenCalledWith('permissions:8');
  });

  it.each([
    ['Learner', 'setting', 'update'],
    ['Learner', 'word', 'delete'],
    ['Super Admin', 'word', 'get-all'],
    ['Administrator', 'word', 'get-all'],
  ])(
    'stops an administrator widening %s with %s:%s',
    async (title, resource, action) => {
      mockRoleAndPermission(title, resource, action);
      const save = jest.spyOn(RolePermission, 'save');
      const { access, policy, auditService } = fakeServices({
        'permissions:2': new Set(['role:assign-permission', 'word:get-all']),
      });
      const controller = new RolePublicController(access, policy, auditService);

      await expect(
        controller.assignPermission(3, { permissionId: 4 }, requestAs(2)),
      ).rejects.toMatchObject({ status: 403 });
      expect(save).not.toHaveBeenCalled();
    },
  );
});
