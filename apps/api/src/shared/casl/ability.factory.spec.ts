import { subject } from '@casl/ability';
import { AdminPermissionEntity } from '../../api/admin-permission/entities/admin-permission.entity';
import { AdminRoleEntity } from '../../api/admin-role/entities/admin-role.entity';
import { AdminUserEntity } from '../../api/admin-user/entities/admin-user.entity';
import { UserEntity } from '../../api/user/entities/user.entity';
import { AutoIncrementID } from '../../common/types/common.type';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CaslAbilityFactory } from './ability.factory';

describe('CaslAbilityFactory', () => {
  let factory: CaslAbilityFactory;

  beforeEach(() => {
    factory = new CaslAbilityFactory();
  });

  it('grants permissions matching role permission keys', () => {
    const permissions = [
      new AdminPermissionEntity({
        key: `${AppActions.Read}:${AppSubjects.User}`,
      }),
      new AdminPermissionEntity({
        key: `${AppActions.Create}:${AppSubjects.User}`,
      }),
    ];
    const role = new AdminRoleEntity({ permissionEntities: permissions });
    const user = new AdminUserEntity({ roles: [role] });

    const ability = factory.createForAdmin(user);

    expect(ability.can(AppActions.Read, AppSubjects.User)).toBe(true);
    expect(ability.can(AppActions.Create, AppSubjects.User)).toBe(true);
    expect(ability.can(AppActions.Delete, AppSubjects.User)).toBe(false);
  });

  it('handles user with empty or undefined roles', () => {
    const user = new AdminUserEntity({ roles: [] });
    const ability = factory.createForAdmin(user);

    expect(ability.can(AppActions.Read, AppSubjects.User)).toBe(false);
  });
});

describe('entity subjects and member abilities', () => {
  const factory = new CaslAbilityFactory();

  it('matches entity instances and explicitly tagged plain objects', () => {
    const admin = new AdminUserEntity({
      roles: [
        new AdminRoleEntity({
          permissionEntities: [
            new AdminPermissionEntity({ key: 'update:USER' }),
          ],
        }),
      ],
    });
    const ability = factory.createForAdmin(admin);
    expect(
      ability.can(
        AppActions.Update,
        new UserEntity({ id: '1' as AutoIncrementID }),
      ),
    ).toBe(true);
    expect(
      ability.can(
        AppActions.Update,
        subject(AppSubjects.User, { id: '1' as AutoIncrementID }),
      ),
    ).toBe(true);
    expect(ability.can(AppActions.Update, new AdminRoleEntity())).toBe(false);
  });

  it('ignores unregistered subjects, actions and malformed keys', () => {
    const admin = new AdminUserEntity({
      roles: [
        new AdminRoleEntity({
          permissionEntities: [
            'update:UNKNOWN',
            'unknown:USER',
            'manage:all:extra',
          ].map((key) => new AdminPermissionEntity({ key })),
        }),
      ],
    });
    expect(factory.createForAdmin(admin).rules).toEqual([]);
  });

  it('limits members to their own profile without inheriting admin grants', () => {
    const user = new UserEntity({ id: '1' as AutoIncrementID });
    const ability = factory.createForActor({ type: 'user', user });
    expect(ability.can(AppActions.Update, user)).toBe(true);
    expect(
      ability.can(
        AppActions.Update,
        new UserEntity({ id: '2' as AutoIncrementID }),
      ),
    ).toBe(false);
    expect(ability.can(AppActions.Delete, user)).toBe(false);
    expect(ability.can(AppActions.Update, AppSubjects.Page)).toBe(false);
    expect(ability.can(AppActions.Manage, AppSubjects.All)).toBe(false);
  });
});
