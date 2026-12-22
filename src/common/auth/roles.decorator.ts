import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role } from '../../modules/users/user.entity';

export const ROLES_KEY = 'roles';
/** Restrict a route to the given roles. ADMIN always passes. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Shape of the JWT payload / request.user */
export interface AuthUser {
  userId: number;
  username: string;
  role: Role;
  /** Site chosen at login (the "working site"), like usersitename in the VBA. */
  siteId: number;
  siteName: string;
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
