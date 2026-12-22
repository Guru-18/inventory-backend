import { calcLine, GstType } from './receipt-calc';
import { round2 } from './round';

/**
 * Purchase order maths (PurchaseForm.frm:768 TxtAmount_Enter, TxtGSTAmount_Enter; totals as on the
 * Module3.bas PO print).
 */

/** amount = (rate - discount%) x qty; GST on the amount. */
export function calcPoLine(line: {
  orderQty: number;
  rate: number;
  discountPct: number;
  gstPct: number;
}) {
  const amounts = calcLine({
    invoiceQty: line.orderQty,
    acceptedQty: line.orderQty,
    rate: line.rate,
    discountPct: line.discountPct,
    gstRatePct: line.gstPct,
    gstType: 'IGST',
  });
  return { amount: amounts.amount, gstAmount: amounts.igstAmount };
}

export function poTotals(items: { amount: number; gstAmount: number }[], gstType: GstType) {
  const basic = round2(items.reduce((sum, item) => sum + item.amount, 0));
  const gst = round2(items.reduce((sum, item) => sum + item.gstAmount, 0));
  const cgst = gstType === 'CGST_SGST' ? round2(gst / 2) : 0;
  const sgst = gstType === 'CGST_SGST' ? round2(gst - cgst) : 0; // the two halves always add up to the GST
  return { basic, cgst, sgst, igst: gstType === 'IGST' ? gst : 0, gst, total: round2(basic + gst) };
}

const PREFIX: Record<string, string> = {
  'PURCHASE ORDER': 'PO',
  'WORK ORDER': 'WO',
  'RATE CONTRACT ORDER': 'RO',
  'COMPOSITE ORDER': 'CO',
};
export const ORDER_TYPES = Object.keys(PREFIX);

/** PurchaseForm.frm:500-515: PO-2026-001. The printed number adds the revision: PO-2026-001-R0. */
export const poNumber = (orderType: string, year: string, no: number) =>
  `${PREFIX[orderType]}-${year}-${String(no).padStart(3, '0')}`;
