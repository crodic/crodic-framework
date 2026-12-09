import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { EmailLogEntity } from './entities/email-log.entity';

export class EmailLogPolicy extends EntityPolicy<EmailLogEntity> {
  readonly subject = AppSubjects.EmailLog;

  get entity(): string {
    return 'EmailLogEntity';
  }
  readonly actions = [AppActions.Read];
}
