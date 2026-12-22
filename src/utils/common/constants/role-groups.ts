import { UserRole } from '../enum/user-role.enum';

/** Role groups that mirror the legacy ribbon getVisible callbacks (Module3.bas). */
export const DATA_ENTRY = [UserRole.USER, UserRole.ADMIN]; // ShowForUserAdmin: MRN, MON, Issue, Return, Rentals
export const PURCHASE = [UserRole.PURCHASER, UserRole.ADMIN]; // ShowForPurchaserAdmin: Purchase, Item stock, Rate ledger
export const REPORTS = [UserRole.USER, UserRole.VIEWER, UserRole.PURCHASER, UserRole.ADMIN]; // ShowForUserViewerPurchaserAdmin
export const ADMIN_ONLY = [UserRole.ADMIN]; // ShowForAdminOnly: new item / supplier / user
