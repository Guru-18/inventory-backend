import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, QTY } from '../../utils/database/numeric.transformer';
import { ReceiptLine } from './receipt-line.entity';

/**
 * MRN = Material Receipt Note (Excel: MRN_<SITE>.xlsx [MRN$]; one row per line, header repeated).
 * Here the header and lines are split. rvNo is the per-site running receipt number (RV_NO).
 */
@Entity('receipt')
@Index(['siteId', 'rvNo'], { unique: true })
@Index(['siteId', 'supplierName', 'invoiceNo', 'challanNo'])
export class Receipt extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ type: 'int' })
  rvNo: number;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 40, nullable: true })
  gateEntryNo: string | null;

  @Column({ type: 'int', nullable: true })
  supplierId: number | null;

  @Column({ length: 200 })
  supplierName: string;

  @Column({ type: 'varchar', length: 15, nullable: true })
  supplierGstin: string | null;

  /** PURCHASE | TRANSFER | RENTAL | NOT KNOWN (derived from supplier type) */
  @Column({ length: 20, default: 'PURCHASE' })
  receiptType: string;

  /** CGST_SGST | IGST */
  @Column({ length: 10, default: 'IGST' })
  gstType: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  challanNo: string | null;

  @Column({ type: 'date', nullable: true })
  challanDate: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  invoiceNo: string | null;

  @Column({ type: 'date', nullable: true })
  invoiceDate: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  poNo: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  weighSlipNo: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  transportationMode: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  vehicleNo: string | null;

  @Column({ ...QTY })
  grossWeight: number;

  @Column({ type: 'date', nullable: true })
  vehicleInDate: string | null;

  @Column({ ...QTY })
  tareWeight: number;

  @Column({ type: 'date', nullable: true })
  tareWeightDate: string | null;

  @Column({ ...QTY })
  moistureDeduction: number;

  @Column({ ...QTY })
  netReceiptWeight: number;

  @Column({ type: 'varchar', length: 10, nullable: true })
  vehicleTimeIn: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  vehicleTimeOut: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  ewayBillNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  operatorName: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ ...MONEY })
  tcsAmount: number;

  /** Sum of line totals + TCS (Excel GROSS_AMOUNT). */
  @Column({ ...MONEY })
  grossAmount: number;

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  updatedBy: string | null;

  @OneToMany(() => ReceiptLine, (line) => line.receipt, { cascade: true, eager: false })
  lines: ReceiptLine[];
}
