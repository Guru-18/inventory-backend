import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, QTY } from '../../utils/database/numeric.transformer';
import { MaterialOutLine } from './material-out-line.entity';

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
