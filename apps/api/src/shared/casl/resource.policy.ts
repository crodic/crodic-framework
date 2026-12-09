import { ForbiddenException } from '@nestjs/common';
import { AutoIncrementID } from '../../common/types/common.type';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { Subjects } from './ability.factory';
import { AuthorizationContext } from './authorization.type';

/** Shared permission checks; domain policies define record-level constraints. */
export abstract class ResourcePolicy {
  protected assertAllowed(
    context: AuthorizationContext,
    action: AppActions,
    resource: Subjects,
    condition = true,
  ): void {
    const { actor, ability } = context;
    if (
      actor.type === 'admin' &&
      ability.can(AppActions.Manage, AppSubjects.All)
    ) {
      return;
    }

    if (!ability.can(action, resource) || !condition) {
      throw new ForbiddenException(
        'You are not allowed to perform this action',
      );
    }
  }

  protected isOwner(
    { actor }: AuthorizationContext,
    owners: {
      adminId?: AutoIncrementID | null;
      userId?: AutoIncrementID | null;
    },
  ): boolean {
    const ownerId = actor.type === 'admin' ? owners.adminId : owners.userId;
    return ownerId != null && String(ownerId) === String(actor.user.id);
  }
}
