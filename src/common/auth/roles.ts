import { Role } from '../../modules/users/user.entity';

/** Role groups that mirror the legacy ribbon getVisible callbacks (Module3.bas). */
export const DATA_ENTRY = [Role.USER, Role.ADMIN]; // ShowForUserAdmin: MRN, MON, Issue, Return, Rentals
export const PURCHASE = [Role.PURCHASER, Role.ADMIN]; // ShowForPurchaserAdmin: Purchase, Item stock, Rate ledger
export const REPORTS = [Role.USER, Role.VIEWER, Role.PURCHASER, Role.ADMIN]; // ShowForUserViewerPurchaserAdmin
export const ADMIN_ONLY = [Role.ADMIN]; // ShowForAdminOnly: new item / supplier / user
