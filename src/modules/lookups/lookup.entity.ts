import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';

/**
 * Drop-down values (Excel: itemmaster.xlsx [Variables$] columns).
 * Categories: UNIT, ISSUE_TYPE, RETURN_TYPE, USED_FOR, TRANSPORTATION_MODE, MATERIAL_TYPE,
 * MATERIAL_HEAD, GST_RATE, PAYMENT_TERMS, FREIGHT_TERMS, MACHINERY_TYPE, RENTAL_UNIT,
 * RENTAL_ITEM, TOWER.
 * TOWER values are per site (Variables clustername/towername) -> siteId set.
 * GENERAL_TERM = general terms & conditions printed on every PO (purchase_orders.xlsx
 * [GEN_TERMS_AND_CONDITIONS$]).
 * siteId = 0 means "all sites" (kept non-null so the unique index works).
 */
export const LOOKUP_CATEGORIES = [
  'UNIT',
  'ISSUE_TYPE',
  'RETURN_TYPE',
  'USED_FOR',
  'TRANSPORTATION_MODE',
  'MATERIAL_TYPE',
  'MATERIAL_HEAD',
  'GST_RATE',
  'PAYMENT_TERMS',
  'FREIGHT_TERMS',
  'MACHINERY_TYPE',
  'RENTAL_UNIT',
  'RENTAL_ITEM',
  'TOWER',
  'GENERAL_TERM',
] as const;
export type LookupCategory = (typeof LOOKUP_CATEGORIES)[number];

@Entity('lookup')
@Index(['category', 'siteId', 'value'], { unique: true })
export class Lookup extends BaseEntity {
  @Column({ length: 40 })
  category: string;

  @Column({ length: 1000 })
  value: string;

  @Column({ type: 'int', default: 0 })
  siteId: number;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @Column({ default: true })
  isActive: boolean;
}
