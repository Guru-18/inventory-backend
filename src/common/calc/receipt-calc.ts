/**
 * Pure calculation rules ported from the VBA ReceiptForm / MaterialOutForm / RentalPartywise.
 * Keep these free of NestJS / DB code so they are easy to unit-test.
 * Legacy references are noted next to each rule (legacy/vba/<file>:<line>).
 */

export type GstType = 'CGST_SGST' | 'IGST';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * GST split rule (ReceiptForm.frm:1698-1745, TxtSupplierGSTNo_Change):
 * if the supplier GSTIN's first two digits equal the site's state code, or the supplier is "CASH",
 * tax is split CGST + SGST; otherwise IGST.
 */
export function decideGstType(supplierGstin: string | null | undefined, siteStateCode: string | null | undefined): GstType {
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
export function calcLine(i: LineAmountInput): LineAmounts {
  const qty = billableQty(i.invoiceQty, i.acceptedQty, i.tolerancePct ?? 0);
  const netRate = i.rate - (i.rate * (i.discountPct ?? 0)) / 100;
  const amount = round2(netRate * qty);
  const gst = i.gstRatePct ?? 0;
  let cgstRate = 0, sgstRate = 0, igstRate = 0;
  if (i.gstType === 'CGST_SGST') {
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
 * Edit MRN (ReceiptForm.frm:374-410 loads the stored amounts, :1172 editlvdetailsline changes only the chosen line):
 * a line whose inputs were not touched keeps its stored amounts. Legacy rows do not always match calcLine
 * (rounding, weighbridge qty), so recalculating them would silently change old bills.
 */
export function sameLineInputs(a: LineInputs, b: LineInputs): boolean {
  const eq = (x: number, y: number) => Math.abs(x - y) < 1e-6;
  return (
    a.itemCode === b.itemCode &&
    eq(a.invoiceQty, b.invoiceQty) && eq(a.acceptedQty, b.acceptedQty) && eq(a.tolerancePct, b.tolerancePct) &&
    eq(a.rate, b.rate) && eq(a.discountPct, b.discountPct) && eq(a.gstRatePct, b.gstRatePct)
  );
}

/**
 * Keys used more often than allowed: once per document, except that a document which already has repeats
 * (imported data) may keep as many as it has. Issues use the item code as key, MRNs use mrnLineKey.
 */
export function repeatedItems(keys: string[], existingKeys: string[] = []): string[] {
  const count = (list: string[], c: string) => list.filter((x) => x === c).length;
  return [...new Set(keys)].filter((c) => count(keys, c) > Math.max(1, count(existingKeys, c)));
}

/** On an MRN the same item may repeat at a different rate (ReceiptForm.frm:2906 ItemAlreadyExists). */
export const mrnLineKey = (l: { itemCode: string; rate: number }) => `${l.itemCode} at rate ${Number(l.rate.toFixed(4))}`;

/**
 * Convert a quantity entered in the item's purchase unit to the stock (standard) unit.
 * Item master has unit1 / conversion1 / conversion2 (MonthlyStockReport.frm CreateStockSheet).
 * stdQty = qty * conversion2 / conversion1 when both are set, otherwise qty unchanged.
 * TODO(verify): confirm the exact direction of conversion1/conversion2 with the site team.
 */
export function toStockQty(qty: number, conversion1?: number | null, conversion2?: number | null): number {
  if (!conversion1 || !conversion2) return qty;
  return (qty * conversion2) / conversion1;
}

/**
 * Rental (hire shuttering) rent for a period (RentalPartywise.frm:326, 369, 412):
 * rent per day = rent per month per piece / 30 (fixed 30 days, not calendar days);
 * rent = rent per day * quantity on hire * number of days (inclusive).
 */
export function rentForPeriod(rentPerMonthPerPiece: number, qtyOnHire: number, days: number): number {
  return (rentPerMonthPerPiece / 30) * qtyOnHire * days;
}

/** Inclusive day count used by the rental report: (to - (from - 1)). */
export function inclusiveDays(from: Date, to: Date): number {
  const MS = 24 * 60 * 60 * 1000;
  const f = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const t = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((t - f) / MS) + 1;
}

/**
 * GSTIN format check (Module2.bas IsWrongGSTIN): 15 chars matching
 * [0-3][0-9] + 5 letters + 4 digits + letter + [1-9A-Z] + 'Z' + [A-Z0-9], state code 01..37.
 * "CASH" is accepted for cash purchases (ReceiptForm treats it specially).
 */
export function isValidGstin(gstin: string | null | undefined): boolean {
  if (!gstin) return false;
  const g = gstin.trim().toUpperCase();
  if (g === 'CASH') return true;
  if (!/^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[A-Z0-9]$/.test(g)) return false;
  const state = Number(g.slice(0, 2));
  return state >= 1 && state <= 37;
}

/** Vehicle number clean-up (Module2.bas CleanVehicleNo): upper-case, keep only A-Z and 0-9. */
export function cleanVehicleNo(v: string | null | undefined): string {
  return (v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
