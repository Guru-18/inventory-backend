import { ConflictException } from '@nestjs/common';

/**
 * Pairs the lines sent by an edit screen with the saved lines. Saved lines get new ids on every save, so an id
 * we do not know means the screen was opened before someone else saved the document.
 */
export function matchSavedLines<T extends { id: number }>(saved: T[], sent: { id?: number }[], docName: string): Map<number, T> {
  const byId = new Map(saved.map((l) => [l.id, l]));
  const ids = sent.filter((l) => l.id !== undefined).map((l) => l.id!);
  if (ids.some((id) => !byId.has(id)) || new Set(ids).size !== ids.length) {
    throw new ConflictException(`This ${docName} was changed by someone else. Reload the page and make your changes again.`);
  }
  return byId;
}
