/**
 * Pure rules for issue slips. The legacy Issueform.frm had no amount fields; the sheet columns are
 * RATE ... TOTAL_DEBIT_AMOUNT.
 */

import { round2, round3 } from './round';

/**
 * Only chargeable issues are debited to the contractor. "CHARGABLE" is a common typo in the legacy
 * data.
 */
export const isChargeable = (issueType: string) =>
  /^CHARGE?ABLE/.test(issueType.trim().toUpperCase());

export interface IssueLineAmounts {
  amount: number; // rate x qty
  totalAmount: number; // amount + GST
  totalDebitAmount: number; // totalAmount + handling charge (no GST on handling)
}

export function calcIssueLine(line: {
  qtyIssued: number;
  rate: number;
  gstPct: number;
  handlingCharge: number;
}): IssueLineAmounts {
  const amount = round2(line.rate * line.qtyIssued);
  const totalAmount = round2(amount + (amount * line.gstPct) / 100);
  return { amount, totalAmount, totalDebitAmount: round2(totalAmount + line.handlingCharge) };
}

/** Items issued beyond the available stock. The same item on several lines is added up. */
export function stockShortages(
  lines: { itemCode: string; qtyIssued: number }[],
  available: Map<string, number>,
) {
  const wanted = new Map<string, number>();
  for (const line of lines) {
    wanted.set(line.itemCode, (wanted.get(line.itemCode) ?? 0) + line.qtyIssued);
  }
  return [...wanted]
    .map(([itemCode, qty]) => ({
      itemCode,
      qty: round3(qty),
      available: round3(available.get(itemCode) ?? 0),
    }))
    .filter((item) => item.qty > item.available);
}

/**
 * Return lines (Returnform.frm:126, :789): both quantities are needed. Accepting more than was
 * returned is a typing mistake.
 */
export function returnQtyError(line: { qtyReturned: number; qtyAccepted: number }): string | null {
  if (line.qtyReturned <= 0) return 'enter the quantity returned';
  if (line.qtyAccepted <= 0) return 'enter the quantity accepted';
  if (line.qtyAccepted > line.qtyReturned) return 'accepted qty is more than returned qty';
  return null;
}
