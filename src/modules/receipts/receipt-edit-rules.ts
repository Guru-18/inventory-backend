import { findLockedChanges } from '../../common/locked-changes';
import { CreateReceiptDto } from './receipts.dto';
import { Receipt } from './receipt.entity';

/**
 * What a site USER may not change on a saved MRN; only an ADMIN can
 * (ReceiptForm.frm:1800-1822 UserForm_Activate, :2890 LockUI_ForEdit).
 * `next` is the result of ReceiptsService.build().
 */
export function lockedMrnChanges(
  before: Receipt,
  next: Receipt,
  dto: Pick<CreateReceiptDto, 'lines'>,
): string[] {
  return findLockedChanges({
    before,
    next,
    sentLines: dto.lines,
    lockedFields: [
      ['date', 'receipt date'],
      ['supplierName', 'supplier'],
      ['supplierGstin', 'supplier GSTIN'],
      ['gateEntryNo', 'gate entry no'],
      ['poNo', 'PO no'],
      ['challanNo', 'challan no'],
      ['challanDate', 'challan date'],
    ],
    lockedQty: { field: 'acceptedQty', label: 'accepted qty' },
  });
}
