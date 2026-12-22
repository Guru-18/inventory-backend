import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../utils/database/numeric.transformer';
import { MaterialOut } from './material-out.entity';

@Entity('material_out_line')
@Index(['itemCode'])
export class MaterialOutLine extends BaseEntity {
  @ManyToOne(() => MaterialOut, (materialOut) => materialOut.lines, { onDelete: 'CASCADE' })
  materialOut: MaterialOut;

  @Column({ type: 'int' })
  materialOutId: number;

  @Column({ type: 'int' })
  lineNo: number;

  @Column({ type: 'int', nullable: true })
  itemId: number | null;

  @Column({ length: 40 })
  itemCode: string;

  @Column({ length: 300 })
  itemDescription: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  hsnCode: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  make: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  size: string | null;

  @Column({ length: 20 })
  unit: string;

  @Column({ ...QTY })
  qty: number;

  @Column({ ...QTY })
  stockQty: number;

  @Column({ ...RATE })
  rate: number;

  @Column({ ...PCT })
  discountPct: number;

  @Column({ ...MONEY })
  amount: number;

  @Column({ ...PCT })
  cgstRate: number;

  @Column({ ...MONEY })
  cgstAmount: number;

  @Column({ ...PCT })
  sgstRate: number;

  @Column({ ...MONEY })
  sgstAmount: number;

  @Column({ ...PCT })
  igstRate: number;

  @Column({ ...MONEY })
  igstAmount: number;

  @Column({ ...MONEY })
  lineTotal: number;

  @Column({ type: 'varchar', length: 80, nullable: true })
  materialHead: string | null;
}
