import { norm } from '../../common/text';
import { CreateMaterialOutDto } from './material-out.dto';
import { MaterialOut } from './material-out.entity';

/**
 * What a site USER may not change on a saved MON; only ADMIN can (MaterialOutForm.frm:1179-1196 UserForm_Activate,
 * :2243 LockUI_ForEdit). `next` is the normalised result of MaterialOutService.build().
 */
export function lockedMonChanges(before: MaterialOut, next: MaterialOut, dto: Pick<CreateMaterialOutDto, 'lines'>): string[] {
  const out: string[] = [];
  const fields: [keyof MaterialOut, string][] = [
    ['date', 'date'], ['partyName', 'party'], ['partyGstin', 'party GSTIN'], ['gatePassNo', 'gate pass no'],
    ['challanNo', 'challan no'], ['challanDate', 'challan date'],
  ];
  for (const [key, label] of fields) if ((before[key] ?? null) !== (next[key] ?? null)) out.push(label);

  const sent = new Map(dto.lines.filter((l) => l.id !== undefined).map((l) => [l.id!, l]));
  if (dto.lines.some((l) => l.id === undefined)) out.push('adding items');
  if (before.lines.some((l) => !sent.has(l.id))) out.push('removing items');
  const kept = before.lines.filter((l) => sent.has(l.id));
  if (kept.some((l) => norm(sent.get(l.id)!.itemCode) !== l.itemCode)) out.push('item code');
  if (kept.some((l) => Math.abs(sent.get(l.id)!.qty - l.qty) > 1e-6)) out.push('qty');
  return out;
}
