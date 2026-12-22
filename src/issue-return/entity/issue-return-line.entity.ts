import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, PCT, QTY, RATE } from '../../utils/database/numeric.transformer';
import { IssueReturn } from './issue-return.entity';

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
