import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppSubjects } from '../../utils/permissions.constant';

export class SpotlightPolicy extends EntityPolicy {
  readonly subject = AppSubjects.Spotlight;

  get entity(): string {
    return 'SpotlightBannerEntity';
  }
}
