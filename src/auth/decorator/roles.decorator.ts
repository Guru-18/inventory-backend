import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../utils/common/enum/user-role.enum';

export const ROLES_KEY = 'roles';
/** Restrict a route to the given roles. ADMIN always passes. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
