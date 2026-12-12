import { ForbiddenException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AdminRolePolicy } from '../../api/admin-role/admin-role.policy';
import { AdminRoleEntity } from '../../api/admin-role/entities/admin-role.entity';
import { AdminUserPolicy } from '../../api/admin-user/admin-user.policy';
import { AdminUserEntity } from '../../api/admin-user/entities/admin-user.entity';
import { AutoIncrementID } from '../../common/types/common.type';
import { AppActions } from '../../utils/permissions.constant';
import { adminContext } from '../../../test/fixtures/authorization';
import {
  assertManageAdmin,
  assertNotLastSuperAdmin,
  assertRoleAssignment,
  assertSuperAdmin,
} from './admin-access';

const development = new AdminRoleEntity({
  id: '1' as AutoIncrementID,
  name: 'Development',
  permissionEntities: [],
});
const management = new AdminRoleEntity({
  id: '2' as AutoIncrementID,
  name: 'Management',
  permissionEntities: [],
});
const superRole = new AdminRoleEntity({
  id: '3' as AutoIncrementID,
  name: 'SUPER ADMIN',
  isSystem: true,
});
const superContext = adminContext(['manage:all']);

describe('admin delegation and escalation prevention', () => {
  it('denies assignment by default, even when the actor may create or update admins', () => {
    const context = adminContext(['create:ADMIN', 'update:ADMIN']);
    if (context.actor.type === 'admin')
      context.actor.user.roles.push(development);
    expect(() => assertRoleAssignment(context, [development])).toThrow(
      ForbiddenException,
    );
    expect(() => assertRoleAssignment(undefined, [development])).toThrow(
      ForbiddenException,
    );
  });

  it('requires both the assignment permission and an explicit delegation', () => {
    expect(() =>
      assertRoleAssignment(adminContext(['assignRoles:ADMIN']), [development]),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertRoleAssignment(adminContext(['create:ADMIN'], [development]), [
        development,
      ]),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertRoleAssignment(adminContext(['assignRoles:ADMIN'], [development]), [
        development,
      ]),
    ).not.toThrow();
  });

  it('lets A delegate Development without holding it and stops B from granting Management', () => {
    const a = adminContext(['assignRoles:ADMIN'], [development, management]);
    const b = adminContext(['assignRoles:ADMIN'], [development]);
    expect(() =>
      assertRoleAssignment(a, [development, management]),
    ).not.toThrow();
    expect(() => assertRoleAssignment(b, [development])).not.toThrow();
    expect(() => assertRoleAssignment(b, [management])).toThrow(
      ForbiddenException,
    );
    expect(() => assertSuperAdmin(b)).toThrow(ForbiddenException);
  });

  it('never allows delegated SUPER assignment, including a malformed legacy delegation', () => {
    expect(() =>
      assertRoleAssignment(adminContext(['assignRoles:ADMIN'], [superRole]), [
        superRole,
      ]),
    ).toThrow(ForbiddenException);
    expect(() => assertRoleAssignment(superContext, [superRole])).not.toThrow();
  });

  it('blocks profile and status changes outside the target scope and protects SUPER accounts', () => {
    const b = adminContext(
      ['update:ADMIN', 'delete:ADMIN', 'assignRoles:ADMIN'],
      [development],
    );
    const target = new AdminUserEntity({
      id: '12' as AutoIncrementID,
      roles: [development, management],
    });
    expect(() => assertManageAdmin(b, target)).toThrow(ForbiddenException);
    target.roles = [superRole];
    expect(() =>
      new AdminUserPolicy().authorize(b, AppActions.Update, target),
    ).toThrow(ForbiddenException);
    expect(() =>
      new AdminUserPolicy().authorize(b, AppActions.AssignRoles, target),
    ).toThrow(ForbiddenException);
    target.roles = [development];
    expect(() =>
      new AdminUserPolicy().authorize(b, AppActions.Update, target),
    ).not.toThrow();
  });

  it('prevents role editing as an indirect escalation path', () => {
    const b = adminContext(
      ['create:ROLE', 'update:ROLE', 'delete:ROLE'],
      [development],
    );
    for (const action of [
      AppActions.Create,
      AppActions.Update,
      AppActions.Delete,
    ]) {
      expect(() => new AdminRolePolicy().authorizeAction(b, action)).toThrow(
        ForbiddenException,
      );
      expect(() =>
        new AdminRolePolicy().authorize(b, action, development),
      ).toThrow(ForbiddenException);
      expect(() =>
        new AdminRolePolicy().authorize(superContext, action, development),
      ).not.toThrow();
    }
    expect(() =>
      new AdminRolePolicy().authorize(
        superContext,
        AppActions.Update,
        superRole,
      ),
    ).toThrow(ForbiddenException);
  });

  it('keeps the last active SUPER account and permits demotion only when another remains', async () => {
    const getCount = jest.fn().mockResolvedValue(0);
    const qb = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount,
    };
    const manager = {
      getRepository: () => ({ createQueryBuilder: () => qb }),
    } as unknown as EntityManager;
    const target = new AdminUserEntity({
      id: '12' as AutoIncrementID,
      roles: [superRole],
    });
    await expect(
      assertNotLastSuperAdmin(manager, target, [development]),
    ).rejects.toThrow(ForbiddenException);
    await expect(assertNotLastSuperAdmin(manager, target)).rejects.toThrow(
      ForbiddenException,
    );
    getCount.mockResolvedValue(1);
    await expect(
      assertNotLastSuperAdmin(manager, target, [development]),
    ).resolves.toBeUndefined();
    getCount.mockClear();
    await expect(
      assertNotLastSuperAdmin(manager, target, [superRole]),
    ).resolves.toBeUndefined();
    expect(getCount).not.toHaveBeenCalled();
  });
});
