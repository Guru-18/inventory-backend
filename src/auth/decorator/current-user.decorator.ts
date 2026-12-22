import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from '../../utils/common/interfaces/auth-user.interface';

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
