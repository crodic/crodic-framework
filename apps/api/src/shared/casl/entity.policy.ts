import { subject } from '@casl/ability';
import { ForbiddenException } from '@nestjs/common';
import { AutoIncrementID } from '../../common/types/common.type';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { AuthorizationContext } from './authorization.type';
import { ResourcePolicy } from './resource.policy';

export interface PolicyRecord {
  id: AutoIncrementID;
}

/** Domain policies combine role permissions with record-level constraints. */
export abstract class EntityPolicy<
  T extends PolicyRecord = PolicyRecord,
> extends ResourcePolicy {
  abstract readonly subject: AppSubjects;
  protected readonly defaultActions: readonly AppActions[] = [
    AppActions.Read,
    AppActions.Create,
    AppActions.Update,
    AppActions.Delete,
  ];
  readonly actions: readonly AppActions[] = this.defaultActions;

  get entity(): string {
    return this.subject;
  }

  authorizeAction(context: AuthorizationContext, action: AppActions): void {
    if (!this.actions.includes(action)) {
      throw new ForbiddenException(
        'This action is not supported by this resource',
      );
    }
    this.assertAllowed(context, action, this.subject);
  }

  authorize(
    context: AuthorizationContext,
    action: AppActions,
    record?: T,
  ): void {
    if (!this.actions.includes(action)) {
      throw new ForbiddenException(
        'This action is not supported by this resource',
      );
    }
    this.assertAllowed(
      context,
      action,
      record ? subject(this.subject, { ...record }) : this.subject,
      this.condition(context, action, record),
    );
    // Invariants apply to every actor, including super administrators.
    this.assertInvariant(context, action, record);
  }

  protected condition(
    context: AuthorizationContext,
    _action: AppActions,
    _record?: T,
  ): boolean {
    return context.actor.type === 'admin';
  }

  protected assertInvariant(
    _context: AuthorizationContext,
    _action: AppActions,
    _record?: T,
  ): void {}
}
