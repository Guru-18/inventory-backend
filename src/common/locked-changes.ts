import { norm } from './text';

interface SavedLine {
  id: number;
  itemCode: string;
}
interface SentLine {
  id?: number;
  itemCode: string;
}

/**
 * Finds the changes that only an ADMIN may make on a saved MRN or MON.
 * Returns them in words for the store keeper, for example ['supplier', 'adding items'].
 */
export function findLockedChanges<
  Header extends { lines: SavedLine[] },
  Line extends SentLine,
>(options: {
  before: Header;
  /** The new values after clean-up, so typing the same value again does not count as a change. */
  next: Header;
  sentLines: Line[];
  /** Header fields that are locked, with the name to show. */
  lockedFields: [keyof Header, string][];
  /** The quantity that is locked, with the name to show. */
  lockedQty: { field: keyof Line & keyof Header['lines'][number]; label: string };
}): string[] {
  const { before, next, sentLines, lockedFields, lockedQty } = options;
  const changes: string[] = [];

  for (const [field, label] of lockedFields) {
    if ((before[field] ?? null) !== (next[field] ?? null)) changes.push(label);
  }

  // A line without an id is new. A saved line that was not sent back was removed.
  const sentById = new Map<number, Line>();
  for (const line of sentLines) {
    if (line.id !== undefined) sentById.set(line.id, line);
  }
  if (sentLines.some((line) => line.id === undefined)) changes.push('adding items');
  if (before.lines.some((line) => !sentById.has(line.id))) changes.push('removing items');

  // Lines that are in both: compare the item and the quantity.
  const keptLines = before.lines.filter((line) => sentById.has(line.id));
  const isItemChanged = keptLines.some(
    (line) => norm(sentById.get(line.id)!.itemCode) !== line.itemCode,
  );
  if (isItemChanged) changes.push('item code');

  const isQtyChanged = keptLines.some((line: Header['lines'][number]) => {
    const oldQty = Number(line[lockedQty.field]);
    const newQty = Number(sentById.get(line.id)![lockedQty.field]);
    return Math.abs(newQty - oldQty) > 1e-6;
  });
  if (isQtyChanged) changes.push(lockedQty.label);

  return changes;
}
