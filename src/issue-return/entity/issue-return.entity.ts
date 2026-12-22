import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { IssueReturnLine } from './issue-return-line.entity';

/**
 * Return of previously issued material back to the site store
 * (Excel: ISSUE_RETURN_<SITE>.xlsx [IssueReturn$]). Increases stock by qtyAccepted.
 */
@Entity('issue_return')
@Index(['siteId', 'slipNo'], { unique: true })
export class IssueReturn extends BaseEntity {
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
  returnType: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  requestedBy: string | null;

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

  @OneToMany(() => IssueReturnLine, (line) => line.issueReturn, { cascade: true })
  lines: IssueReturnLine[];
}
