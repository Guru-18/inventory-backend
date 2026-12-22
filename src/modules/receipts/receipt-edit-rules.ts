import { norm } from '../../common/text';
import { CreateReceiptDto } from './receipts.dto';
import { Receipt } from './receipt.entity';

/**
 * What a site USER may not change on a saved MRN; only ADMIN can (ReceiptForm.frm:1800-1822 UserForm_Activate,
 * :2890 LockUI_ForEdit). Returns the locked things that were changed, in words for the store keeper.
 * `next` is the normalised result of ReceiptsService.build(), so retyping the same value does not count.
 */
export function lockedMrnChanges(before: Receipt, next: Receipt, dto: Pick<CreateReceiptDto, 'lines'>): string[] {
  const out: string[] = [];
  const fields: [keyof Receipt, string][] = [
    ['date', 'receipt date'], ['supplierName', 'supplier'], ['supplierGstin', 'supplier GSTIN'], ['gateEntryNo', 'gate entry no'],
    ['poNo', 'PO no'], ['challanNo', 'challan no'], ['challanDate', 'challan date'],
  ];
  for (const [key, label] of fields) if ((before[key] ?? null) !== (next[key] ?? null)) out.push(label);

  const sent = new Map(dto.lines.filter((l) => l.id !== undefined).map((l) => [l.id!, l]));
  if (dto.lines.some((l) => l.id === undefined)) out.push('adding items');
  if (before.lines.some((l) => !sent.has(l.id))) out.push('removing items');
  const kept = before.lines.filter((l) => sent.has(l.id));
  if (kept.some((l) => norm(sent.get(l.id)!.itemCode) !== l.itemCode)) out.push('item code');
  if (kept.some((l) => Math.abs(sent.get(l.id)!.acceptedQty - l.acceptedQty) > 1e-6)) out.push('accepted qty');
  return out;
}
