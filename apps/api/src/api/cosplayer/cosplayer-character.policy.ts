import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CosplayerCharacterEntity } from './entities/cosplayer-character.entity';

export class CosplayerCharacterPolicy extends EntityPolicy<CosplayerCharacterEntity> {
  readonly subject = AppSubjects.Cosplayer;

  get entity(): string {
    return 'CosplayerCharacterEntity';
  }

  protected condition(
    context: AuthorizationContext,
    _action: AppActions,
    record?: CosplayerCharacterEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    return !record || this.isOwner(context, { userId: record.userId });
  }
}
