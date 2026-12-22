import { UserRole } from '../utils/common/enum/user-role.enum';

/** Documents that can carry a scan -> who may add one. All of these tables have a site_id. */
export const WHO_MAY_ATTACH: Record<string, UserRole[]> = {
  receipt: [UserRole.USER],
  material_out: [UserRole.USER],
  issue: [UserRole.USER],
  issue_return: [UserRole.USER],
  rental_transaction: [UserRole.USER],
  indent: [UserRole.USER],
  purchase_order: [UserRole.PURCHASER],
};
