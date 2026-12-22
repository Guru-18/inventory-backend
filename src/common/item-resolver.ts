import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Item } from '../modules/items/item.entity';
import { norm } from './text';

/** Loads the item master rows for the given codes; throws if any code is unknown. */
export async function resolveItems(em: EntityManager, codes: string[]): Promise<Map<string, Item>> {
  const unique = [...new Set(codes.map(norm))];
  const items = await em.getRepository(Item).findBy({ code: In(unique) });
  const map = new Map(items.map((i) => [i.code, i]));
  const missing = unique.filter((c) => !map.has(c));
  if (missing.length) throw new BadRequestException(`Unknown item code(s): ${missing.join(', ')}`);
  return map;
}
