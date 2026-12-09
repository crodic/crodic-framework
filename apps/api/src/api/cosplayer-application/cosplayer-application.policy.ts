import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppSubjects } from '../../utils/permissions.constant';

export class CosplayerApplicationPolicy extends EntityPolicy {
  readonly subject = AppSubjects.User;

  get entity(): string {
    return 'CosplayerApplicationEntity';
  }
}
