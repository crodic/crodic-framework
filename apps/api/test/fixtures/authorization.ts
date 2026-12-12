import { AdminPermissionEntity } from '../../src/api/admin-permission/entities/admin-permission.entity';
import { AdminRoleEntity } from '../../src/api/admin-role/entities/admin-role.entity';
import { AdminUserEntity } from '../../src/api/admin-user/entities/admin-user.entity';
import { AutoIncrementID } from '../../src/common/types/common.type';
import { CaslAbilityFactory } from '../../src/shared/casl/ability.factory';
import { AuthorizationContext } from '../../src/shared/casl/authorization.type';

export function adminContext(
  keys: string[],
  assignableRoles: AdminRoleEntity[] = [],
): AuthorizationContext {
  const user = new AdminUserEntity({
    id: '9000' as AutoIncrementID,
    assignableRoles,
    roles: [
      new AdminRoleEntity({
        id: '9000' as AutoIncrementID,
        permissionEntities: keys.map(
          (key) => new AdminPermissionEntity({ key }),
        ),
      }),
    ],
  });
  return {
    actor: { type: 'admin', user },
    ability: new CaslAbilityFactory().createForAdmin(user),
  };
}
