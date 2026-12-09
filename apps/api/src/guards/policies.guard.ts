import {
  CanActivate,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import {
  IS_AUTH_OPTIONAL,
  IS_PUBLIC,
  SKIP_POLICIES,
} from '../common/constants/app.constant';
import {
  CHECK_ANY_POLICIES_KEY,
  CHECK_POLICIES_KEY,
  PolicyHandler,
} from '../decorators/policies.decorator';
import { CaslAbilityFactory } from '../shared/casl/ability.factory';
import { AuthorizationRequest } from '../shared/casl/authorization.type';

@Injectable()
export class PoliciesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private caslFactory: CaslAbilityFactory,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);

    const isSkipPolicies = this.reflector.getAllAndOverride<boolean>(
      SKIP_POLICIES,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<AuthorizationRequest>();
    const actor = request.authorizationActor;
    delete request.authorization;
    if (actor) {
      const ability = this.caslFactory.createForActor(actor);
      request.authorization = { actor, ability };
    }

    if (isPublic) return true;

    const policies = this.reflector.getAllAndOverride<PolicyHandler[]>(
      CHECK_POLICIES_KEY,
      [context.getHandler(), context.getClass()],
    );

    const anyPolicies = this.reflector.getAllAndOverride<PolicyHandler[]>(
      CHECK_ANY_POLICIES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (policies !== undefined && anyPolicies !== undefined) {
      throw new InternalServerErrorException(
        'Only one policy decorator is allowed per route',
      );
    }

    if (isSkipPolicies) {
      if (policies !== undefined || anyPolicies !== undefined) {
        throw new InternalServerErrorException(
          'SkipPolicies cannot be combined with a policy decorator',
        );
      }
      const isAuthOptional = this.reflector.getAllAndOverride<boolean>(
        IS_AUTH_OPTIONAL,
        [context.getHandler(), context.getClass()],
      );
      if (!actor && !isAuthOptional) throw new UnauthorizedException();
      return true;
    }

    const handlers = policies ?? anyPolicies;
    if (!handlers?.length) {
      throw new InternalServerErrorException(
        'Routes using PoliciesGuard must declare a non-empty CheckPolicies or CheckAnyPolicies, or explicitly use SkipPolicies',
      );
    }

    if (!actor) throw new UnauthorizedException();
    return this.evaluate(handlers, request, anyPolicies !== undefined);
  }

  private evaluate(
    handlers: PolicyHandler[],
    request: AuthorizationRequest,
    any: boolean,
  ): boolean | Promise<boolean> {
    const authorization = request.authorization!;
    const results = handlers.map((handler) =>
      typeof handler === 'function'
        ? handler(authorization.ability, authorization)
        : handler.handle(authorization, request, this.dataSource),
    );
    const combine = (values: boolean[]) =>
      any ? values.some(Boolean) : values.every(Boolean);
    return results.some((result) => typeof result !== 'boolean')
      ? Promise.all(results).then(combine)
      : combine(results as boolean[]);
  }
}
