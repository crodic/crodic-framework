import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { EEventStatus } from './constants/event.constant';
import { EventEntity } from './entities/event.entity';

export class EventPolicy extends EntityPolicy<EventEntity> {
  readonly subject = AppSubjects.Event;
  readonly actions = [...this.defaultActions, AppActions.Publish];

  get entity(): string {
    return 'EventEntity';
  }

  protected condition(
    context: AuthorizationContext,
    action: AppActions,
    event?: EventEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    return (
      action === AppActions.Read &&
      (!event || event.status !== EEventStatus.DRAFT)
    );
  }
}
