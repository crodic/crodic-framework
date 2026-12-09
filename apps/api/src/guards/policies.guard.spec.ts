import {
  ExecutionContext,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminPermissionEntity } from '../api/admin-permission/entities/admin-permission.entity';
import { AdminRoleEntity } from '../api/admin-role/entities/admin-role.entity';
import { AdminUserEntity } from '../api/admin-user/entities/admin-user.entity';
import { UserEntity } from '../api/user/entities/user.entity';
import { AutoIncrementID } from '../common/types/common.type';
import { AuthOptional } from '../decorators/auth-optional.decorator';
import {
  CheckAnyPolicies,
  CheckPolicies,
} from '../decorators/policies.decorator';
import { Public } from '../decorators/public.decorator';
import { SkipPolicies } from '../decorators/skip-policies.decorator';
import { CaslAbilityFactory } from '../shared/casl/ability.factory';
import {
  AuthorizationActor,
  AuthorizationRequest,
} from '../shared/casl/authorization.type';
import { AppActions, AppSubjects } from '../utils/permissions.constant';
import { PoliciesGuard } from './policies.guard';

class Routes {
  @Public()
  publicRoute() {}

  @SkipPolicies()
  selfService() {}

  @AuthOptional()
  @SkipPolicies()
  optionalSelfService() {}

  @CheckPolicies((ability) => ability.can(AppActions.Read, AppSubjects.Role))
  readRoles() {}

  @AuthOptional()
  @CheckPolicies((ability) => ability.can(AppActions.Read, AppSubjects.Role))
  optionalReadRoles() {}

  @AuthOptional()
  optionalWithoutPolicy() {}

  withoutPolicy() {}

  @CheckPolicies()
  emptyAll() {}

  @CheckAnyPolicies()
  emptyAny() {}

  @CheckPolicies(() => true)
  @CheckAnyPolicies(() => true)
  conflictingPolicies() {}

  @SkipPolicies()
  @CheckPolicies(() => true)
  skipWithPolicy() {}

  @AuthOptional()
  @CheckPolicies({ handle: async () => false })
  optionalAsyncDeny() {}

  @CheckPolicies({ handle: async () => false }, { handle: async () => true })
  asyncAll() {}

  @CheckAnyPolicies({ handle: async () => false }, { handle: async () => true })
  asyncAny() {}
}

@CheckPolicies(() => true)
class InheritedRoutes {
  inherited() {}

  @CheckPolicies(() => false)
  override() {}
}

const adminActor = (permissions: string[] = []): AuthorizationActor => ({
  type: 'admin',
  user: new AdminUserEntity({
    id: '1' as AutoIncrementID,
    roles: [
      new AdminRoleEntity({
        permissionEntities: permissions.map(
          (key) => new AdminPermissionEntity({ key }),
        ),
      }),
    ],
  }),
});

function executionContext(
  method: keyof Routes,
  actor?: AuthorizationActor,
): { context: ExecutionContext; request: AuthorizationRequest } {
  const request = { authorizationActor: actor } as AuthorizationRequest;
  const context = {
    getHandler: () => Routes.prototype[method],
    getClass: () => Routes,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('PoliciesGuard', () => {
  let guard: PoliciesGuard;
  beforeEach(() => {
    guard = new PoliciesGuard(new Reflector(), new CaslAbilityFactory());
  });

  it('allows a public guest without creating an authenticated context', () => {
    const { context, request } = executionContext('publicRoute');
    expect(guard.canActivate(context)).toBe(true);
    expect(request.authorization).toBeUndefined();
  });

  it.each(['publicRoute', 'selfService', 'optionalSelfService'] as const)(
    'creates the authenticated context before bypassing %s',
    (method) => {
      const actor = adminActor();
      const { context, request } = executionContext(method, actor);
      expect(guard.canActivate(context)).toBe(true);
      expect(request.authorization?.actor).toBe(actor);
      expect(
        request.authorization?.ability.can(AppActions.Read, AppSubjects.Role),
      ).toBe(false);
    },
  );

  it('does not let SkipPolicies bypass required authentication', () => {
    const { context } = executionContext('selfService');
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('allows a guest only when optional authentication explicitly skips policies', () => {
    const { context, request } = executionContext('optionalSelfService');
    expect(guard.canActivate(context)).toBe(true);
    expect(request.authorization).toBeUndefined();
  });

  it.each([
    'withoutPolicy',
    'optionalWithoutPolicy',
    'emptyAll',
    'emptyAny',
    'conflictingPolicies',
    'skipWithPolicy',
  ] as const)(
    'rejects invalid policy configuration on %s even for super admins',
    (method) => {
      const { context } = executionContext(method, adminActor(['manage:all']));
      expect(() => guard.canActivate(context)).toThrow(
        InternalServerErrorException,
      );
    },
  );

  it('rejects an optional guest route that forgot its authorization declaration', () => {
    const { context } = executionContext('optionalWithoutPolicy');
    expect(() => guard.canActivate(context)).toThrow(
      InternalServerErrorException,
    );
  });

  it.each(['readRoles', 'optionalReadRoles'] as const)(
    'requires an authenticated actor when a policy is declared on %s',
    (method) => {
      const { context } = executionContext(method);
      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    },
  );

  it.each(['readRoles', 'optionalReadRoles'] as const)(
    'enforces role permissions on %s',
    (method) => {
      expect(
        guard.canActivate(executionContext(method, adminActor()).context),
      ).toBe(false);
      expect(
        guard.canActivate(
          executionContext(method, adminActor(['read:ROLE'])).context,
        ),
      ).toBe(true);
    },
  );

  it('awaits an auth-optional policy instead of bypassing it', async () => {
    const { context } = executionContext('optionalAsyncDeny', adminActor());
    await expect(guard.canActivate(context)).resolves.toBe(false);
  });

  it.each([
    ['asyncAll', false],
    ['asyncAny', true],
  ] as const)(
    'awaits record policy results for %s',
    async (method, allowed) => {
      const { context } = executionContext(method, adminActor());
      await expect(guard.canActivate(context)).resolves.toBe(allowed);
    },
  );

  it('creates a member context without inheriting admin grants', () => {
    const user = new UserEntity({ id: '1' as AutoIncrementID });
    const { context, request } = executionContext('selfService', {
      type: 'user',
      user,
    });
    expect(guard.canActivate(context)).toBe(true);
    expect(request.authorization?.ability.can(AppActions.Update, user)).toBe(
      true,
    );
    expect(
      request.authorization?.ability.can(AppActions.Manage, AppSubjects.All),
    ).toBe(false);
  });

  it('does not reuse a stale authorization context for an anonymous request', () => {
    const { context, request } = executionContext('optionalSelfService');
    const actor = adminActor(['manage:all']);
    request.authorization = {
      actor,
      ability: new CaslAbilityFactory().createForActor(actor),
    };
    expect(guard.canActivate(context)).toBe(true);
    expect(request.authorization).toBeUndefined();
  });

  it('inherits class policies while allowing method metadata to override them', () => {
    for (const [method, expected] of [
      ['inherited', true],
      ['override', false],
    ] as const) {
      const { context } = executionContext('withoutPolicy', adminActor());
      jest.spyOn(context, 'getClass').mockReturnValue(InheritedRoutes);
      jest
        .spyOn(context, 'getHandler')
        .mockReturnValue(InheritedRoutes.prototype[method]);
      expect(guard.canActivate(context)).toBe(expected);
    }
  });
});
