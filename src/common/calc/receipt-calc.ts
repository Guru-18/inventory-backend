/**
 * Pure calculation rules ported from the VBA ReceiptForm / MaterialOutForm / RentalPartywise.
 * Keep these free of NestJS / DB code so they are easy to unit-test.
 * Legacy references are noted next to each rule (legacy/vba/<file>:<line>, see docs/LEGACY_MAP.md).
 */

import { round2 } from './round';

export type GstType = 'CGST_SGST' | 'IGST';

/**
 * GST split rule (ReceiptForm.frm:1698-1745, TxtSupplierGSTNo_Change):
 * if the supplier GSTIN's first two digits equal the site's state code, or the supplier is "CASH",
 * tax is split CGST + SGST; otherwise IGST.
 */
export function decideGstType(
  supplierGstin: string | null | undefined,
  siteStateCode: string | null | undefined,
): GstType {
  const gstin = (supplierGstin ?? '').trim().toUpperCase();
  if (gstin === 'CASH') return 'CGST_SGST';
  const site = (siteStateCode ?? '').trim().padStart(2, '0');
  if (gstin.length >= 2 && site !== '00' && gstin.slice(0, 2) === site) return 'CGST_SGST';
  return 'IGST';
}

/**
 * Billable quantity with tolerance (ReceiptForm.frm:1655-1690):
 * if accepted qty + tolerance% of invoice qty covers the invoice qty, bill the invoice qty,
 * otherwise bill only the accepted qty.
 */
export function billableQty(invoiceQty: number, acceptedQty: number, tolerancePct: number): number {
  return acceptedQty + (invoiceQty * tolerancePct) / 100 >= invoiceQty ? invoiceQty : acceptedQty;
}

export interface LineAmountInput {
  invoiceQty: number;
  acceptedQty: number;
  tolerancePct?: number;
  rate: number;
  discountPct?: number;
  gstRatePct?: number;
  gstType: GstType;
}

export interface LineAmounts {
  billableQty: number;
  netRate: number;
  amount: number; // taxable value
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  lineTotal: number; // amount + taxes  (Excel column INVOICE_AMOUNT per line)
}

/** Line amount + GST for an MRN / MON line. */
export function calcLine(input: LineAmountInput): LineAmounts {
  const qty = billableQty(input.invoiceQty, input.acceptedQty, input.tolerancePct ?? 0);
  const netRate = input.rate - (input.rate * (input.discountPct ?? 0)) / 100;
  const amount = round2(netRate * qty);
  const gst = input.gstRatePct ?? 0;
  let cgstRate = 0;
  let sgstRate = 0;
  let igstRate = 0;
  if (input.gstType === 'CGST_SGST') {
    cgstRate = gst / 2;
    sgstRate = gst / 2;
  } else {
    igstRate = gst;
  }
  const cgstAmount = round2((amount * cgstRate) / 100);
  const sgstAmount = round2((amount * sgstRate) / 100);
  const igstAmount = round2((amount * igstRate) / 100);
  return {
    billableQty: qty,
    netRate,
    amount,
    cgstRate,
    cgstAmount,
    sgstRate,
    sgstAmount,
    igstRate,
    igstAmount,
    lineTotal: round2(amount + cgstAmount + sgstAmount + igstAmount),
  };
}

/** The values a user can type on a line that drive its amount and tax. */
export interface LineInputs {
  itemCode: string;
  invoiceQty: number;
  acceptedQty: number;
  tolerancePct: number;
  rate: number;
  discountPct: number;
  gstRatePct: number;
}

/**
 * Edit MRN (ReceiptForm.frm:374-410 loads the stored amounts, :1172 editlvdetailsline changes
 * only the chosen line):
 * a line whose inputs were not touched keeps its stored amounts. Legacy rows do not always match
 * calcLine
 * (rounding, weighbridge qty), so recalculating them would silently change old bills.
 */
export function sameLineInputs(a: LineInputs, b: LineInputs): boolean {
  const isEqual = (x: number, y: number) => Math.abs(x - y) < 1e-6;
  return (
    a.itemCode === b.itemCode &&
    isEqual(a.invoiceQty, b.invoiceQty) &&
    isEqual(a.acceptedQty, b.acceptedQty) &&
    isEqual(a.tolerancePct, b.tolerancePct) &&
    isEqual(a.rate, b.rate) &&
    isEqual(a.discountPct, b.discountPct) &&
    isEqual(a.gstRatePct, b.gstRatePct)
  );
}

/**
 * Keys used more often than allowed: once per document, except that a document which already has
 * repeats
 * (imported data) may keep as many as it has. Issues use the item code as key, MRNs use mrnLineKey.
 */
export function repeatedItems(keys: string[], existingKeys: string[] = []): string[] {
  const count = (list: string[], code: string) => list.filter((x) => x === code).length;
  return [...new Set(keys)].filter(
    (code) => count(keys, code) > Math.max(1, count(existingKeys, code)),
  );
}

/**
 * On an MRN the same item may repeat at a different rate (ReceiptForm.frm:2906 ItemAlreadyExists).
 */
export const mrnLineKey = (line: { itemCode: string; rate: number }) =>
  `${line.itemCode} at rate ${Number(line.rate.toFixed(4))}`;

/**
 * Convert a quantity entered in the item's purchase unit to the stock (standard) unit.
 * Item master has unit1 / conversion1 / conversion2 (MonthlyStockReport.frm CreateStockSheet).
 * stdQty = qty * conversion2 / conversion1 when both are set, otherwise qty unchanged.
 * TODO(verify): confirm the exact direction of conversion1/conversion2 with the site team.
 */
export function toStockQty(
  qty: number,
  conversion1?: number | null,
  conversion2?: number | null,
): number {
  if (!conversion1 || !conversion2) return qty;
  return (qty * conversion2) / conversion1;
}

/**
 * Rental (hire shuttering) rent for a period (RentalPartywise.frm:326, 369, 412):
 * rent per day = rent per month per piece / 30 (fixed 30 days, not calendar days);
 * rent = rent per day * quantity on hire * number of days (inclusive).
 */
export function rentForPeriod(
  rentPerMonthPerPiece: number,
  qtyOnHire: number,
  days: number,
): number {
  return (rentPerMonthPerPiece / 30) * qtyOnHire * days;
}

/** Inclusive day count used by the rental report: (to - (from - 1)). */
export function inclusiveDays(from: Date, to: Date): number {
  const DAY_IN_MS = 24 * 60 * 60 * 1000;
  const fromDay = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toDay = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toDay - fromDay) / DAY_IN_MS) + 1;
}

/**
 * GSTIN format check (Module2.bas IsWrongGSTIN): 15 chars matching
 * [0-3][0-9] + 5 letters + 4 digits + letter + [1-9A-Z] + 'Z' + [A-Z0-9], state code 01..37.
 * "CASH" is accepted for cash purchases (ReceiptForm treats it specially).
 */
export function isValidGstin(gstin: string | null | undefined): boolean {
  if (!gstin) return false;
  const cleanGstin = gstin.trim().toUpperCase();
  if (cleanGstin === 'CASH') return true;
  if (!/^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[A-Z0-9]$/.test(cleanGstin)) return false;
  const state = Number(cleanGstin.slice(0, 2));
  return state >= 1 && state <= 37;
}

/** Vehicle number clean-up (Module2.bas CleanVehicleNo): upper-case, keep only A-Z and 0-9. */
export function cleanVehicleNo(value: string | null | undefined): string {
  return (value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
