/**
 * Roles from the legacy login (loginform.frm) and ribbon (customUI14.xml):
 * USER      - data entry for ONE site (must match the site they are assigned to)
 * PURCHASER - purchase orders, item stock, rate ledger, reports; any site
 * VIEWER    - reports only; any site
 * ADMIN     - everything incl. masters and users; any site
 */
export enum UserRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
  PURCHASER = 'PURCHASER',
  VIEWER = 'VIEWER',
}
