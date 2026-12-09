import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CosplayerProfileEntity } from './entities/cosplayer-profile.entity';

export class CosplayerProfilePolicy extends EntityPolicy<CosplayerProfileEntity> {
  readonly subject = AppSubjects.Cosplayer;

  get entity(): string {
    return 'CosplayerProfileEntity';
  }

  protected condition(
    context: AuthorizationContext,
    _action: AppActions,
    record?: CosplayerProfileEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    return !record || this.isOwner(context, { userId: record.userId });
  }
}
