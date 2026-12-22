import { findLockedChanges } from '../utils/helpers/locked-changes';
import { CreateMaterialOutDto } from './dto/create-material-out.dto';
import { MaterialOut } from './entity/material-out.entity';

/**
 * What a site USER may not change on a saved MON; only an ADMIN can
 * (MaterialOutForm.frm:1179-1196 UserForm_Activate, :2243 LockUI_ForEdit).
 * `next` is the result of MaterialOutService.build().
 */
export function lockedMonChanges(
  before: MaterialOut,
  next: MaterialOut,
  dto: Pick<CreateMaterialOutDto, 'lines'>,
): string[] {
  return findLockedChanges({
    before,
    next,
    sentLines: dto.lines,
    lockedFields: [
      ['date', 'date'],
      ['partyName', 'party'],
      ['partyGstin', 'party GSTIN'],
      ['gatePassNo', 'gate pass no'],
      ['challanNo', 'challan no'],
      ['challanDate', 'challan date'],
    ],
    lockedQty: { field: 'qty', label: 'qty' },
  });
}
