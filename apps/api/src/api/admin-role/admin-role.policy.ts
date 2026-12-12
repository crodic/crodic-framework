import { assertSuperAdmin } from '../../shared/casl/admin-access';
import { ForbiddenException } from '@nestjs/common';
import { SYSTEM_ROLE_NAME } from '../../common/constants/app.constant';
import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { AdminRoleEntity } from './entities/admin-role.entity';

export class AdminRolePolicy extends EntityPolicy<AdminRoleEntity> {
  readonly subject = AppSubjects.Role;

  get entity(): string {
    return 'AdminRoleEntity';
  }

  authorizeAction(context: AuthorizationContext, action: AppActions): void {
    super.authorizeAction(context, action);
    if (action !== AppActions.Read) assertSuperAdmin(context);
  }

  protected assertInvariant(
    context: AuthorizationContext,
    action: AppActions,
    role?: AdminRoleEntity,
  ): void {
    if (action !== AppActions.Read) assertSuperAdmin(context);
    if (
      role &&
      (action === AppActions.Update || action === AppActions.Delete) &&
      (role.isSystem || role.name === SYSTEM_ROLE_NAME)
    ) {
      throw new ForbiddenException('System roles cannot be updated or deleted');
    }
  }
}
