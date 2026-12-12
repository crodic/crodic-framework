import { assertManageAdmin } from '../../shared/casl/admin-access';
import { ForbiddenException } from '@nestjs/common';
import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { AdminUserEntity } from './entities/admin-user.entity';

export class AdminUserPolicy extends EntityPolicy<AdminUserEntity> {
  readonly subject = AppSubjects.Admin;
  readonly actions = [...this.defaultActions, AppActions.AssignRoles];

  get entity(): string {
    return 'AdminUserEntity';
  }

  protected assertInvariant(
    context: AuthorizationContext,
    action: AppActions,
    admin?: AdminUserEntity,
  ): void {
    if (admin && action !== AppActions.Read) assertManageAdmin(context, admin);
    if (
      action === AppActions.Delete &&
      admin &&
      context.actor.type === 'admin' &&
      admin.id === context.actor.user.id
    ) {
      throw new ForbiddenException('You cannot delete your own admin account');
    }
  }
}
