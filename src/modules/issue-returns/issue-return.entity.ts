import { Column, Entity, Index, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../common/database/numeric.transformer';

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

@Entity('issue_return_line')
@Index(['itemCode'])
export class IssueReturnLine extends BaseEntity {
  @ManyToOne(() => IssueReturn, (issueReturn) => issueReturn.lines, { onDelete: 'CASCADE' })
  issueReturn: IssueReturn;

  @Column({ type: 'int' })
  issueReturnId: number;

  @Column({ type: 'int' })
  lineNo: number;

  @Column({ type: 'int', nullable: true })
  itemId: number | null;

  @Column({ length: 40 })
  itemCode: string;

  @Column({ length: 300 })
  itemDescription: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  make: string | null;

  @Column({ length: 20 })
  unit: string;

  @Column({ ...QTY })
  qtyReturned: number;

  @Column({ ...QTY })
  qtyAccepted: number;

  @Column({ type: 'varchar', length: 80, nullable: true })
  materialHead: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  usedFor: string | null;

  @Column({ ...RATE })
  rate: number;

  @Column({ ...MONEY })
  amount: number;

  @Column({ ...PCT })
  gstPct: number;

  @Column({ ...MONEY })
  totalAmount: number;
}
