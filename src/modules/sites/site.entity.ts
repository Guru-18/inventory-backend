import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';

/** A construction site / project (Excel: itemmaster.xlsx [SITES$] + config.txt SITE= lines). */
@Entity('site')
export class Site extends BaseEntity {
  @Index({ unique: true })
  @Column({ length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  state: string | null;

  /** 2-digit GST state code, used for the CGST/SGST vs IGST decision. */
  @Column({ type: 'varchar', length: 2, nullable: true })
  stateCode: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  contactPerson: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  contactNo: string | null;

  /** GSTIN printed on purchase orders. */
  @Column({ type: 'varchar', length: 15, nullable: true })
  gstin: string | null;

  /** Site (shipping) address. */
  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ type: 'text', nullable: true })
  billingAddress: string | null;

  @Column({ default: true })
  isActive: boolean;
}
