import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { NotificationEntity } from './entities/notification.entity';

export class NotificationPolicy extends EntityPolicy<NotificationEntity> {
  readonly subject = AppSubjects.Notification;

  get entity(): string {
    return 'NotificationEntity';
  }

  protected condition(
    context: AuthorizationContext,
    _action: AppActions,
    record?: NotificationEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    return !record || this.isOwner(context, { userId: record.recipientUserId });
  }
}
