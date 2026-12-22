import { BadRequestException, ConflictException } from '@nestjs/common';
import { mrnLineKey, repeatedItems } from '../calc/receipt-calc';
import { norm } from './text';

/** Checks on the item lines of a document (MRN, MON, issue slip, return slip, indent). */

/**
 * Pairs the lines sent by an edit screen with the saved lines and returns the saved lines by id.
 * Saved lines get new ids on every save, so an id we do not know means that the screen was opened
 * before someone else saved the document.
 */
export function matchSavedLines<T extends { id: number }>(
  savedLines: T[],
  sentLines: { id?: number }[],
  documentName: string,
): Map<number, T> {
  const savedById = new Map(savedLines.map((line) => [line.id, line]));
  const sentIds = sentLines.filter((line) => line.id !== undefined).map((line) => line.id!);

  const hasUnknownId = sentIds.some((id) => !savedById.has(id));
  const hasRepeatedId = new Set(sentIds).size !== sentIds.length;
  if (hasUnknownId || hasRepeatedId) {
    throw new ConflictException(
      `This ${documentName} was changed by someone else. Reload the page and make your changes again.`,
    );
  }
  return savedById;
}

/** Issue, return, indent: an item may be on the document only once. */
export function refuseRepeatedItems(
  sentLines: { itemCode: string }[],
  savedLines: { itemCode: string }[] = [],
) {
  const repeated = repeatedItems(
    sentLines.map((line) => norm(line.itemCode)),
    savedLines.map((line) => line.itemCode),
  );
  if (repeated.length) {
    throw new BadRequestException(`The same item is added twice: ${repeated.join(', ')}`);
  }
}

/** MRN, MON: the same item may be on the document twice only when the rate is different. */
export function refuseRepeatedItemsAtSameRate(
  sentLines: { itemCode: string; rate: number }[],
  savedLines: { itemCode: string; rate: number }[] = [],
) {
  const repeated = repeatedItems(
    sentLines.map((line) => mrnLineKey({ itemCode: norm(line.itemCode), rate: line.rate })),
    savedLines.map(mrnLineKey),
  );
  if (repeated.length) {
    throw new BadRequestException(
      `The same item is added twice at the same rate: ${repeated.join(', ')}`,
    );
  }
}
