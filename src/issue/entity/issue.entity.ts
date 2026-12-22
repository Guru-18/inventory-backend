import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { IssueLine } from './issue-line.entity';

/**
 * Issue slip: material issued from site store to a location/tower/contractor
 * (Excel: ISSUES_<SITE>.xlsx [issues$], flat rows grouped by ISSUE_SLIP_NO). Reduces stock.
 * issueType: FREE ISSUE | CHARGEABLE ISSUE | RETURNABLE ... (lookup ISSUE_TYPE)
 * Chargeable issues carry rate/GST/handling charge -> debited to the contractor (contractor
 * ledger).
 */
@Entity('issue')
@Index(['siteId', 'slipNo'], { unique: true })
export class Issue extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ type: 'int' })
  slipNo: number;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  location: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  towerName: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  area: string | null;

  @Column({ length: 40 })
  issueType: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  requestedBy: string | null;

  /** Contractor (PC_NAME) or DEPARTMENTAL / NEW MACHINE / SAFETY */
  @Column({ type: 'varchar', length: 200, nullable: true })
  contractorName: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  receiverName: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  vehicleMachineNo: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;

  @OneToMany(() => IssueLine, (line) => line.issue, { cascade: true })
  lines: IssueLine[];
}
