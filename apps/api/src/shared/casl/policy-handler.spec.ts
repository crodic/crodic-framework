import { createMongoAbility } from '@casl/ability';
import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { AdminRolePolicy } from '../../api/admin-role/admin-role.policy';
import { AdminUserPolicy } from '../../api/admin-user/admin-user.policy';
import { AdminUserEntity } from '../../api/admin-user/entities/admin-user.entity';
import { TagPolicy } from '../../api/tag/policies/tag.policy';
import { UserEntity } from '../../api/user/entities/user.entity';
import { UserPolicy } from '../../api/user/user.policy';
import { AutoIncrementID } from '../../common/types/common.type';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { AppAbility, CaslAbilityFactory } from './ability.factory';
import { AuthorizationContext } from './authorization.type';
import { checkPolicy } from './policy-handler';

const id = '1' as AutoIncrementID;
function adminContext(
  action: AppActions,
  resource: AppSubjects,
): AuthorizationContext {
  return {
    actor: { type: 'admin', user: new AdminUserEntity({ id }) },
    ability: createMongoAbility<AppAbility>([{ action, subject: resource }]),
  };
}
const request = (params = {}, body = {}) =>
  ({ params, body }) as unknown as Request;

describe('record policy handlers', () => {
  const find = jest.fn();
  const getRepository = jest.fn(() => ({ find }));
  const dataSource = { getRepository } as unknown as DataSource;
  beforeEach(() => jest.clearAllMocks());

  it('denies before querying when the role lacks the permission', () => {
    const handler = checkPolicy(AdminUserPolicy, AppActions.Delete, {
      param: 'id',
    });
    expect(
      handler.handle(
        adminContext(AppActions.Read, AppSubjects.Admin),
        request({ id }),
        dataSource,
      ),
    ).toBe(false);
    expect(getRepository).not.toHaveBeenCalled();
  });

  it('loads the actual record and applies the policy before the controller runs', async () => {
    find.mockResolvedValue([{ id }]);
    const handler = checkPolicy(AdminUserPolicy, AppActions.Delete, {
      param: 'id',
    });
    await expect(
      handler.handle(
        adminContext(AppActions.Delete, AppSubjects.Admin),
        request({ id }),
        dataSource,
      ),
    ).resolves.toBe(false);
    expect(getRepository).toHaveBeenCalledWith('AdminUserEntity');
  });

  it('checks all bulk records and denies the batch when a protected tag is included', async () => {
    find.mockResolvedValue([
      { id, isSystem: false },
      { id: '2', isSystem: true },
    ]);
    const handler = checkPolicy(TagPolicy, AppActions.Delete, {
      bodyIds: 'ids',
    });
    await expect(
      handler.handle(
        adminContext(AppActions.Delete, AppSubjects.Tag),
        request({}, { ids: [id, '2'] }),
        dataSource,
      ),
    ).resolves.toBe(false);
    expect(find).toHaveBeenCalledTimes(1);
  });

  it('supports custom identifiers and restore lookups including trashed records', async () => {
    find.mockResolvedValue([{ id, isSystem: false }]);
    const handler = checkPolicy(TagPolicy, AppActions.Update, {
      bodyIds: 'ids',
      field: 'public_id',
      withDeleted: true,
    });
    await expect(
      handler.handle(
        adminContext(AppActions.Update, AppSubjects.Tag),
        request({}, { ids: ['public-id', 'public-id'] }),
        dataSource,
      ),
    ).resolves.toBe(true);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { public_id: expect.anything() },
        withDeleted: true,
      }),
    );
  });

  it('rejects missing identifiers and records without silently skipping them', async () => {
    const handler = checkPolicy(TagPolicy, AppActions.Delete, {
      bodyIds: 'ids',
    });
    const context = adminContext(AppActions.Delete, AppSubjects.Tag);
    await expect(
      handler.handle(context, request({}, { ids: [123] }), dataSource),
    ).rejects.toThrow(BadRequestException);
    find.mockResolvedValue([]);
    await expect(
      handler.handle(context, request({}, { ids: [id] }), dataSource),
    ).rejects.toThrow(NotFoundException);
  });

  it('fails closed without a data source', async () => {
    const handler = checkPolicy(TagPolicy, AppActions.Update, { param: 'id' });
    await expect(
      handler.handle(
        adminContext(AppActions.Update, AppSubjects.Tag),
        request({ id }),
      ),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('keeps system roles protected even from super admins', async () => {
    find.mockResolvedValue([{ id, isSystem: true }]);
    const handler = checkPolicy(AdminRolePolicy, AppActions.Update, {
      param: 'id',
    });
    await expect(
      handler.handle(
        adminContext(AppActions.Manage, AppSubjects.All),
        request({ id }),
        dataSource,
      ),
    ).resolves.toBe(false);
  });

  it('supports member policies without confusing user and admin identities', async () => {
    const user = new UserEntity({ id });
    const context: AuthorizationContext = {
      actor: { type: 'user', user },
      ability: new CaslAbilityFactory().createForUser(user),
    };
    const handler = checkPolicy(UserPolicy, AppActions.Update, { param: 'id' });
    find.mockResolvedValue([{ id }]);
    await expect(
      handler.handle(context, request({ id }), dataSource),
    ).resolves.toBe(true);
    find.mockResolvedValue([{ id: '2' }]);
    await expect(
      handler.handle(context, request({ id: '2' }), dataSource),
    ).resolves.toBe(false);
    expect(
      checkPolicy(UserPolicy, AppActions.Read).handle(
        context,
        request(),
        dataSource,
      ),
    ).toBe(false);
  });
});
