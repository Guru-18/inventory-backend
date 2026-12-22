import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';
import { QTY, RATE } from '../../common/database/numeric.transformer';

/**
 * Hired scaffolding / shuttering movements (Excel: Hire Scaffoldings_<SITE>.xlsx [Hire
 * Shuttering$]).
 * transType RECEIVED adds to quantity on hire, RETURNED reduces it. qty is stored POSITIVE here;
 * the legacy sheet stored returns as negative numbers (RentalDataEntry.frm:206).
 * Rent per day = rentPerMonthPerPiece / 30 (see common/calc rentForPeriod).
 */
@Entity('rental_transaction')
@Index(['siteId', 'vendorName', 'itemName'])
export class RentalTransaction extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ type: 'date' })
  receivedDate: string;

  @Column({ type: 'date', nullable: true })
  invoiceDate: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  invoiceNo: string | null;

  @Column({ length: 200 })
  vendorName: string;

  @Column({ length: 200 })
  itemName: string;

  @Column({ length: 20 })
  uom: string;

  @Column({ ...QTY })
  qty: number;

  @Column({ ...QTY })
  qtyAccepted: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  location: string | null;

  @Column({ ...RATE })
  rentPerMonthPerPiece: number;

  /** RECEIVED | RETURNED */
  @Column({ length: 20 })
  transType: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  vehicleNo: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;
}
