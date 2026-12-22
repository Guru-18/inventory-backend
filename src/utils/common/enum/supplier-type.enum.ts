/**
 * Supplier type drives the MRN receipt type (ReceiptForm.frm ~line 175):
 * SUPPLIER/CASH -> PURCHASE, SITE -> TRANSFER, RENTAL -> RENTAL.
 */
export enum SupplierType {
  SUPPLIER = 'SUPPLIER',
  CASH = 'CASH',
  SITE = 'SITE',
  RENTAL = 'RENTAL',
}
