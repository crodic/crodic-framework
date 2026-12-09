import type { Request } from 'express';
import type { AdminUserEntity } from '../../api/admin-user/entities/admin-user.entity';
import type { UserEntity } from '../../api/user/entities/user.entity';
import type { AppAbility } from './ability.factory';

export type AuthorizationActor =
  { type: 'admin'; user: AdminUserEntity } | { type: 'user'; user: UserEntity };

export interface AuthorizationContext {
  actor: AuthorizationActor;
  ability: AppAbility;
}

export interface AuthorizationRequest extends Request {
  authorizationActor?: AuthorizationActor;
  authorization?: AuthorizationContext;
}
