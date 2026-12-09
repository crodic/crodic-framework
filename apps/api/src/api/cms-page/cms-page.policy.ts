import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppSubjects } from '../../utils/permissions.constant';

export class CmsPagePolicy extends EntityPolicy {
  readonly subject = AppSubjects.Page;

  get entity(): string {
    return 'CmsPageEntity';
  }
}
