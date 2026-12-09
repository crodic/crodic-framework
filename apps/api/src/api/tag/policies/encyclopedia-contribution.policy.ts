import { AuthorizationContext } from '../../../shared/casl/authorization.type';
import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppSubjects } from '../../../utils/permissions.constant';

export class EncyclopediaContributionPolicy extends EntityPolicy {
  readonly subject = AppSubjects.TagEncyclopedia;

  protected condition(context: AuthorizationContext): boolean {
    return context.actor.type === 'user';
  }
}
