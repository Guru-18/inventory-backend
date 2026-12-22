import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { MONEY, QTY } from '../../utils/database/numeric.transformer';
import { Indent } from './indent.entity';

@Entity('indent_line')
export class IndentLine extends BaseEntity {
  @ManyToOne(() => Indent, (indent) => indent.lines, { onDelete: 'CASCADE' })
  indent: Indent;

  @Column({ type: 'int' })
  indentId: number;

  @Column({ type: 'int' })
  lineNo: number;

  @Column({ length: 40 })
  itemCode: string;

  @Column({ length: 300 })
  itemName: string;

  @Column({ length: 20 })
  unit: string;

  /** Snapshot of stock position when the indent was raised. */
  @Column({ ...QTY })
  cumReceipts: number;

  @Column({ ...QTY })
  cumIssues: number;

  @Column({ ...QTY })
  balance: number;

  @Column({ ...QTY })
  qtyRequired: number;

  @Column({ ...QTY })
  weight: number;

  @Column({ default: true })
  consumable: boolean;

  @Column({ type: 'text', nullable: true })
  technicalSpecification: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  approvedMake: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  areaOfConsumption: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  boqItemNo: string | null;

  @Column({ ...MONEY })
  budgetRate: number;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;
}
