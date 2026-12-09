import { SetMetadata } from '@nestjs/common';
import { AppAbility } from '../shared/casl/ability.factory';
import { AuthorizationContext } from '../shared/casl/authorization.type';
import { EntityPolicyHandler } from '../shared/casl/policy-handler';
export { checkPolicy } from '../shared/casl/policy-handler';

export type PolicyHandler =
  | ((ability: AppAbility, context: AuthorizationContext) => boolean)
  | EntityPolicyHandler;

export const CHECK_POLICIES_KEY = 'check_policies';
export const CHECK_ANY_POLICIES_KEY = 'check_any_policies';

export const CheckPolicies = (...handlers: PolicyHandler[]) =>
  SetMetadata(CHECK_POLICIES_KEY, handlers);

export const CheckAnyPolicies = (...handlers: PolicyHandler[]) =>
  SetMetadata(CHECK_ANY_POLICIES_KEY, handlers);
