import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CronJobLogEntity } from './entities/cron-job-log.entity';

export class CronJobPolicy extends EntityPolicy<CronJobLogEntity> {
  readonly subject = AppSubjects.CronJob;

  get entity(): string {
    return 'CronJobLogEntity';
  }
  readonly actions = [AppActions.Read, AppActions.Manage];
}
