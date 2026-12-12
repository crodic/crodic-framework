import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthorizationRequest } from '../shared/casl/authorization.type';

export const Authorization = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthorizationRequest>().authorization,
);
