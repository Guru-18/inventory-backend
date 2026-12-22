import { calcLine, GstType } from './receipt-calc';

/** Purchase order maths (PurchaseForm.frm:768 TxtAmount_Enter, TxtGSTAmount_Enter; totals as on the Module3.bas PO print). */
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** amount = (rate - discount%) x qty; GST on the amount. */
export function calcPoLine(l: { orderQty: number; rate: number; discountPct: number; gstPct: number }) {
  const c = calcLine({ invoiceQty: l.orderQty, acceptedQty: l.orderQty, rate: l.rate, discountPct: l.discountPct, gstRatePct: l.gstPct, gstType: 'IGST' });
  return { amount: c.amount, gstAmount: c.igstAmount };
}

export function poTotals(items: { amount: number; gstAmount: number }[], gstType: GstType) {
  const basic = round2(items.reduce((s, i) => s + i.amount, 0));
  const gst = round2(items.reduce((s, i) => s + i.gstAmount, 0));
  const cgst = gstType === 'CGST_SGST' ? round2(gst / 2) : 0;
  const sgst = gstType === 'CGST_SGST' ? round2(gst - cgst) : 0; // the two halves always add up to the GST
  return { basic, cgst, sgst, igst: gstType === 'IGST' ? gst : 0, gst, total: round2(basic + gst) };
}

const PREFIX: Record<string, string> = { 'PURCHASE ORDER': 'PO', 'WORK ORDER': 'WO', 'RATE CONTRACT ORDER': 'RO', 'COMPOSITE ORDER': 'CO' };
export const ORDER_TYPES = Object.keys(PREFIX);

/** PurchaseForm.frm:500-515: PO-2026-001. The printed number adds the revision: PO-2026-001-R0. */
export const poNumber = (orderType: string, year: string, no: number) => `${PREFIX[orderType]}-${year}-${String(no).padStart(3, '0')}`;
