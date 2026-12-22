import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';

/** Petty contractor (Excel: STAFF_PC_name_<SITE>.xlsx [PCNAME$]). Shown as PC_NAME on issues. */
@Entity('contractor')
@Index(['siteId', 'name'], { unique: true })
export class Contractor extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ type: 'varchar', length: 40, nullable: true })
  code: string | null;

  @Column({ length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  gstinOrPan: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  ownerName: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  ownerContactNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  authorisedPerson: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  authorisedPersonContactNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email: string | null;

  @Column({ default: true })
  isActive: boolean;
}
