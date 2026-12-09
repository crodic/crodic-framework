import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { UserEntity } from './entities/user.entity';

export class UserPolicy extends EntityPolicy<UserEntity> {
  readonly subject = AppSubjects.User;

  get entity(): string {
    return 'UserEntity';
  }

  protected condition(
    context: AuthorizationContext,
    action: AppActions,
    user?: UserEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    return (
      (action === AppActions.Read || action === AppActions.Update) &&
      !!user &&
      user.id === context.actor.user.id
    );
  }
}
