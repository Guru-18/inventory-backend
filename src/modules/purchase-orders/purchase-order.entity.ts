import { Column, Entity, Index, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../common/database/numeric.transformer';

/**
 * Purchase order (Excel: <shared>\PURCHASE\purchase_orders.xlsx sheets PurchaseOrders,
 * ITEM_DETAILS,
 * TERMS_CONDITIONS, PO_RevisionHistory). The legacy file keeps every revision as new rows with
 * the same PO_ID and a higher REV_NO; here the current revision lives in purchase_order and each
 * saved revision is snapshotted into purchase_order_revision.
 */
@Entity('purchase_order')
@Index(['poNo'], { unique: true })
export class PurchaseOrder extends BaseEntity {
  @Column({ length: 60 })
  poNo: string;

  @Column({ type: 'int', default: 0 })
  revNo: number;

  @Column({ type: 'date', nullable: true })
  revDate: string | null;

  @Column({ type: 'date' })
  poDate: string;

  @Column({ type: 'int' })
  siteId: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  siteContactPerson: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  siteContactNo: string | null;

  @Column({ type: 'int', nullable: true })
  supplierId: number | null;

  @Column({ length: 200 })
  supplierName: string;

  @Column({ type: 'varchar', length: 15, nullable: true })
  supplierGstin: string | null;

  @Column({ type: 'text', nullable: true })
  supplierAddress: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  supplierContactPerson: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  supplierContactNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  supplierEmail: string | null;

  @Column({ type: 'text', nullable: true })
  billingAddress: string | null;

  @Column({ type: 'text', nullable: true })
  shippingAddress: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  indentNo: string | null;

  @Column({ type: 'date', nullable: true })
  indentDate: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  indentApprovedBy: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  orderType: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  materialType: string | null;

  @Column({ length: 10, default: 'IGST' })
  gstType: string;

  @Column({ type: 'date', nullable: true })
  deliveryDate: string | null;

  @Column({ ...MONEY })
  totalAmount: number;

  @Column({ default: false })
  isCancelled: boolean;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  /** Ordered list of terms & conditions (legacy CONDITION1..CONDITION8). */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  terms: string[];

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;

  @OneToMany(() => PurchaseOrderItem, (item) => item.purchaseOrder, { cascade: true })
  items: PurchaseOrderItem[];
}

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

@Entity('purchase_order_revision')
@Index(['purchaseOrderId', 'revNo'], { unique: true })
export class PurchaseOrderRevision extends BaseEntity {
  @Column({ type: 'int' })
  purchaseOrderId: number;

  @Column({ type: 'int' })
  revNo: number;

  @Column({ type: 'jsonb' })
  snapshot: unknown;

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;
}
