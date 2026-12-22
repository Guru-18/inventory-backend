/** Pure rules for issue slips. The legacy Issueform.frm had no amount fields; the sheet columns are RATE ... TOTAL_DEBIT_AMOUNT. */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Only chargeable issues are debited to the contractor. "CHARGABLE" is a common typo in the legacy data. */
export const isChargeable = (issueType: string) => /^CHARGE?ABLE/.test(issueType.trim().toUpperCase());

export interface IssueLineAmounts {
  amount: number; // rate x qty
  totalAmount: number; // amount + GST
  totalDebitAmount: number; // totalAmount + handling charge (no GST on handling)
}

export function calcIssueLine(l: { qtyIssued: number; rate: number; gstPct: number; handlingCharge: number }): IssueLineAmounts {
  const amount = round2(l.rate * l.qtyIssued);
  const totalAmount = round2(amount + (amount * l.gstPct) / 100);
  return { amount, totalAmount, totalDebitAmount: round2(totalAmount + l.handlingCharge) };
}

/** Items issued beyond the available stock. The same item on several lines is added up. */
export function stockShortages(lines: { itemCode: string; qtyIssued: number }[], available: Map<string, number>) {
  const wanted = new Map<string, number>();
  for (const l of lines) wanted.set(l.itemCode, (wanted.get(l.itemCode) ?? 0) + l.qtyIssued);
  const round3 = (n: number) => Math.round(n * 1000) / 1000;
  return [...wanted]
    .map(([itemCode, qty]) => ({ itemCode, qty: round3(qty), available: round3(available.get(itemCode) ?? 0) }))
    .filter((x) => x.qty > x.available);
}

/** Return lines (Returnform.frm:126, :789): both quantities are needed. Accepting more than was returned is a typing mistake. */
export function returnQtyError(l: { qtyReturned: number; qtyAccepted: number }): string | null {
  if (l.qtyReturned <= 0) return 'enter the quantity returned';
  if (l.qtyAccepted <= 0) return 'enter the quantity accepted';
  if (l.qtyAccepted > l.qtyReturned) return 'accepted qty is more than returned qty';
  return null;
}
