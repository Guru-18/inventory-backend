import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../utils/database/numeric.transformer';
import { Receipt } from './receipt.entity';

@Entity('receipt_line')
@Index(['itemCode'])
export class ReceiptLine extends BaseEntity {
  @ManyToOne(() => Receipt, (receipt) => receipt.lines, { onDelete: 'CASCADE' })
  receipt: Receipt;

  @Column({ type: 'int' })
  receiptId: number;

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
  invoiceQty: number;

  @Column({ ...QTY })
  acceptedQty: number;

  /** acceptedQty converted to the item's stock unit (see toStockQty). Used for stock. */
  @Column({ ...QTY })
  stockQty: number;

  @Column({ ...PCT })
  tolerancePct: number;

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
