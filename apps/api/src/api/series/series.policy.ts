import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppSubjects } from '../../utils/permissions.constant';

export class SeriesPolicy extends EntityPolicy {
  readonly subject = AppSubjects.Tag;

  get entity(): string {
    return 'SeriesEntity';
  }
}
