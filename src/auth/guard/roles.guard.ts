import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../utils/common/enum/user-role.enum';
import { AuthUser } from '../../utils/common/interfaces/auth-user.interface';
import { ROLES_KEY } from '../decorator/roles.decorator';

/** Global guard: enforces @Roles(...). ADMIN passes every role check. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;
    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user) return false;
    if (user.role === UserRole.ADMIN || roles.includes(user.role)) return true;
    throw new ForbiddenException('Your role cannot perform this action');
  }
}
