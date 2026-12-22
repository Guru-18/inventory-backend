import { UserRole } from '../enum/user-role.enum';

/** Shape of the JWT payload / request.user */
export interface AuthUser {
  userId: number;
  username: string;
  role: UserRole;
  /** Site chosen at login (the "working site"), like usersitename in the VBA. */
  siteId: number;
  siteName: string;
}
