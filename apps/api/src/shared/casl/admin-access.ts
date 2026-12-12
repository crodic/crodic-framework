import { ForbiddenException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AdminRoleEntity } from '../../api/admin-role/entities/admin-role.entity';
import { AdminUserEntity } from '../../api/admin-user/entities/admin-user.entity';
import { SYSTEM_ROLE_NAME } from '../../common/constants/app.constant';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CaslAbilityFactory } from './ability.factory';
import { AuthorizationContext } from './authorization.type';

export const FULL_ACCESS_KEY = 'manage:all';

export function isSuperRole(role: AdminRoleEntity): boolean {
  return (
    role.name === SYSTEM_ROLE_NAME ||
    (role.permissionEntities ?? []).some((p) => p.key === FULL_ACCESS_KEY)
  );
}

export function isSuperAdmin(admin: AdminUserEntity): boolean {
  return (admin.roles ?? []).some(isSuperRole);
}

export function assertSuperAdmin(context?: AuthorizationContext): void {
  if (
    !context ||
    context.actor.type !== 'admin' ||
    !context.ability.can(AppActions.Manage, AppSubjects.All)
  ) {
    throw new ForbiddenException(
      'Only super administrators can perform this action',
    );
  }
}

export function isSuperContext(context?: AuthorizationContext): boolean {
  return (
    !!context &&
    context.actor.type === 'admin' &&
    context.ability.can(AppActions.Manage, AppSubjects.All)
  );
}

export function assertRoleAssignment(
  context: AuthorizationContext | undefined,
  roles: AdminRoleEntity[],
): void {
  if (isSuperContext(context)) return;
  if (
    !context ||
    context.actor.type !== 'admin' ||
    !context.ability.can(AppActions.AssignRoles, AppSubjects.Admin)
  ) {
    throw new ForbiddenException('You cannot assign admin roles');
  }
  const allowed = new Set(
    (context.actor.user.assignableRoles ?? []).map((r) => String(r.id)),
  );
  if (roles.some((r) => isSuperRole(r) || !allowed.has(String(r.id)))) {
    throw new ForbiddenException(
      'The role is outside your delegated assignment scope',
    );
  }
}

/** Profile/status changes must not bypass delegation via email recovery or deletion. */
export function assertManageAdmin(
  context: AuthorizationContext | undefined,
  target: AdminUserEntity,
): void {
  if (isSuperContext(context)) return;
  if (!context || context.actor.type !== 'admin' || isSuperAdmin(target)) {
    throw new ForbiddenException('You cannot manage this admin account');
  }
  const allowed = new Set(
    (context.actor.user.assignableRoles ?? []).map((r) => String(r.id)),
  );
  if (
    !target.roles?.length ||
    target.roles.some((r) => !allowed.has(String(r.id)))
  ) {
    throw new ForbiddenException(
      'The admin is outside your delegated management scope',
    );
  }
}

/** Serialize role/delegation/status mutations across API instances. */
export async function lockAdminAuthorization(
  manager: EntityManager,
): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(78102419)');
}

export async function assertNotLastSuperAdmin(
  manager: EntityManager,
  target: AdminUserEntity,
  nextRoles: AdminRoleEntity[] = [],
): Promise<void> {
  if (!isSuperAdmin(target) || nextRoles.some(isSuperRole) || target.deletedAt)
    return;
  const others = await manager
    .getRepository(AdminUserEntity)
    .createQueryBuilder('admin')
    .innerJoin('admin.roles', 'role')
    .leftJoin('role.permissionEntities', 'permission')
    .where('admin.id != :id', { id: target.id })
    .andWhere('(role.name = :name OR permission.key = :key)', {
      name: SYSTEM_ROLE_NAME,
      key: FULL_ACCESS_KEY,
    })
    .getCount();
  if (!others)
    throw new ForbiddenException(
      'The last super administrator cannot be removed or demoted',
    );
}

/** Re-read the actor after taking the mutation lock so revoked delegation cannot be reused. */
export async function refreshAdminAuthorization(
  manager: EntityManager,
  context?: AuthorizationContext,
): Promise<AuthorizationContext> {
  if (!context || context.actor.type !== 'admin')
    throw new ForbiddenException();
  const user = await manager.getRepository(AdminUserEntity).findOneOrFail({
    where: { id: context.actor.user.id },
    relations: ['roles', 'roles.permissionEntities', 'assignableRoles'],
  });
  return {
    actor: { type: 'admin', user },
    ability: new CaslAbilityFactory().createForAdmin(user),
  };
}
