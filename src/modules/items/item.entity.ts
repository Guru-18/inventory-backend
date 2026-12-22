import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';
import { numeric, PCT } from '../../common/database/numeric.transformer';

/**
 * Item master (Excel: itemmaster.xlsx [Item_master$]). Codes look like RAW1000102, SAF..., MVN...
 */
@Entity('item')
export class Item extends BaseEntity {
  @Index({ unique: true })
  @Column({ length: 40 })
  code: string;

  @Index()
  @Column({ length: 300 })
  description: string;

  /** Stock unit (NOS, KGS, BAGS ...). */
  @Column({ length: 20 })
  unit: string;

  /** Alternative purchase unit + conversion factors (item_master unit1/conversion1/conversion2). */
  @Column({ type: 'varchar', length: 20, nullable: true })
  unit1: string | null;

  @Column({ type: 'numeric', precision: 14, scale: 4, nullable: true, transformer: numeric })
  conversion1: number | null;

  @Column({ type: 'numeric', precision: 14, scale: 4, nullable: true, transformer: numeric })
  conversion2: number | null;

  @Column({ ...PCT })
  gstRate: number;

  @Column({ type: 'varchar', length: 20, nullable: true })
  hsnCode: string | null;

  /** HARDWARE INVENTORY, SAFETY, RAW INVENTORY, STEEL ... */
  @Column({ type: 'varchar', length: 80, nullable: true })
  materialHead: string | null;

  @Column({ default: true })
  isActive: boolean;
}
