import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { norm } from '../utils/helpers/text';
import { Item } from '../item/entity/item.entity';

/** The item selected above a report. */
export async function findReportItem(dataSource: DataSource, code?: string): Promise<Item> {
  if (!code) throw new BadRequestException('Select an item');
  const item = await dataSource.getRepository(Item).findOneBy({ code: norm(code) });
  if (!item) throw new BadRequestException(`Item ${code} not found`);
  return item;
}
