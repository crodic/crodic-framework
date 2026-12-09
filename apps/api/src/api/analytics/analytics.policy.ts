import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { ResourcePolicy } from '../../shared/casl/resource.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';

/** Analytics aggregates several resources and has no individual record lookup. */
export class AnalyticsPolicy extends ResourcePolicy {
  handle(context: AuthorizationContext): boolean {
    this.assertAllowed(
      context,
      AppActions.Read,
      AppSubjects.Analytics,
      context.actor.type === 'admin',
    );
    return true;
  }
}
