import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CosplayerApplicationEntity } from './entities/cosplayer-application.entity';

export class MemberApplicationPolicy extends EntityPolicy<CosplayerApplicationEntity> {
  readonly subject = AppSubjects.Cosplayer;

  get entity(): string {
    return 'CosplayerApplicationEntity';
  }

  protected condition(
    context: AuthorizationContext,
    _action: AppActions,
    record?: CosplayerApplicationEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    return !record || this.isOwner(context, { userId: record.userId });
  }
}
