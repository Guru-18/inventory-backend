import { Column, Entity, Index, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../common/database/numeric.transformer';

/**
 * MON = Material Out Note: material leaving the site - returned to supplier or transferred to
 * another site
 * (Excel: MON_<SITE>.xlsx [MON$]). Reduces stock.
 * outType: RETURN (party is a SUPPLIER) | TRANSFER (party is a SITE)  (MaterialOutForm.frm:229-231)
 */
@Entity('material_out')
@Index(['siteId', 'monNo'], { unique: true })
export class MaterialOut extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ type: 'int' })
  monNo: number;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 40, nullable: true })
  gatePassNo: string | null;

  @Column({ length: 200 })
  partyName: string;

  @Column({ type: 'varchar', length: 15, nullable: true })
  partyGstin: string | null;

  @Column({ length: 20, default: 'RETURN' })
  outType: string;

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

  @Column({ type: 'varchar', length: 40, nullable: true })
  weighSlipNo: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  transportationMode: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  transporterName: string | null;

  @Column({ type: 'varchar', length: 15, nullable: true })
  transporterGstin: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  lrGrNo: string | null;

  @Column({ type: 'date', nullable: true })
  lrGrDate: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  vehicleNo: string | null;

  @Column({ ...QTY })
  grossWeight: number;

  @Column({ ...QTY })
  tareWeight: number;

  @Column({ ...QTY })
  netWeight: number;

  @Column({ type: 'varchar', length: 40, nullable: true })
  ewayBillNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  operatorName: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ ...MONEY })
  totalAmount: number;

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;

  @OneToMany(() => MaterialOutLine, (line) => line.materialOut, { cascade: true })
  lines: MaterialOutLine[];
}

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
