import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../utils/database/numeric.transformer';
import { Issue } from './issue.entity';

@Entity('issue_line')
@Index(['itemCode'])
export class IssueLine extends BaseEntity {
  @ManyToOne(() => Issue, (issue) => issue.lines, { onDelete: 'CASCADE' })
  issue: Issue;

  @Column({ type: 'int' })
  issueId: number;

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
  qtyRequested: number;

  @Column({ ...QTY })
  qtyIssued: number;

  @Column({ type: 'varchar', length: 80, nullable: true })
  materialHead: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  usedFor: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  stockTransferStatus: string | null;

  @Column({ ...RATE })
  rate: number;

  @Column({ ...MONEY })
  amount: number;

  @Column({ ...PCT })
  gstPct: number;

  @Column({ ...MONEY })
  totalAmount: number;

  @Column({ ...MONEY })
  handlingCharge: number;

  @Column({ ...MONEY })
  totalDebitAmount: number;
}
