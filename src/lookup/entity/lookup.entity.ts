import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';

@Entity('lookup')
@Index(['category', 'siteId', 'value'], { unique: true })
export class Lookup extends BaseEntity {
  @Column({ length: 40 })
  category: string;

  @Column({ length: 1000 })
  value: string;

  @Column({ type: 'int', default: 0 })
  siteId: number;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @Column({ default: true })
  isActive: boolean;
}
