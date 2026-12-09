import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { ActivityLogEntity } from './entities/activity-log.entity';

export class ActivityLogPolicy extends EntityPolicy<ActivityLogEntity> {
  readonly subject = AppSubjects.Log;

  get entity(): string {
    return 'ActivityLogEntity';
  }
  readonly actions = [AppActions.Read];
}
