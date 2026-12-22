import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../utils/database/numeric.transformer';
import { PurchaseOrder } from './purchase-order.entity';

@Entity('purchase_order_item')
export class PurchaseOrderItem extends BaseEntity {
  @ManyToOne(() => PurchaseOrder, (order) => order.items, { onDelete: 'CASCADE' })
  purchaseOrder: PurchaseOrder;

  @Column({ type: 'int' })
  purchaseOrderId: number;

  @Column({ type: 'int' })
  lineNo: number;

  @Column({ length: 40 })
  itemCode: string;

  @Column({ length: 300 })
  itemDescription: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  hsnNo: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  make: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  size: string | null;

  @Column({ length: 20 })
  unit: string;

  @Column({ ...QTY })
  orderQty: number;

  @Column({ ...RATE })
  rate: number;

  @Column({ ...PCT })
  discountPct: number;

  @Column({ ...MONEY })
  amount: number;

  @Column({ ...PCT })
  gstPct: number;

  @Column({ ...MONEY })
  gstAmount: number;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;
}
