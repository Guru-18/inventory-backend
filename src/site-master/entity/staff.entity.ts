import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';

/** Site staff who request material (Excel: [STAFF$]). */
@Entity('staff')
@Index(['siteId', 'name'], { unique: true })
export class Staff extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  designation: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  scopeOfWork: string | null;

  @Column({ default: true })
  isActive: boolean;
}
