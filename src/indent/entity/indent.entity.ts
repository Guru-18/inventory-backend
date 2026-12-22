import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { IndentLine } from './indent-line.entity';

/**
 * Material indent (requisition) raised by a site (Excel: INDENT_<SITE>.xlsx [IndentData$]).
 * indentNo like IND-0001.
 */
@Entity('indent')
@Index(['siteId', 'indentNo'], { unique: true })
export class Indent extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ length: 20 })
  indentNo: string;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  approvedBy: string | null;

  /** OPEN | ORDERED | CLOSED */
  @Column({ length: 20, default: 'OPEN' })
  status: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;

  @OneToMany(() => IndentLine, (line) => line.indent, { cascade: true })
  lines: IndentLine[];
}
