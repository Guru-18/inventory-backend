import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Item } from '../../item/entity/item.entity';
import { norm } from './text';

/** Loads the item master rows for the given codes; throws if any code is unknown. */
export async function resolveItems(
  manager: EntityManager,
  codes: string[],
): Promise<Map<string, Item>> {
  const unique = [...new Set(codes.map(norm))];
  const items = await manager.getRepository(Item).findBy({ code: In(unique) });
  const map = new Map(items.map((item) => [item.code, item]));
  const missing = unique.filter((code) => !map.has(code));
  if (missing.length) throw new BadRequestException(`Unknown item code(s): ${missing.join(', ')}`);
  return map;
}
