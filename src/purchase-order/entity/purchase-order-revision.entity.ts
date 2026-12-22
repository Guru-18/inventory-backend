import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';

@Entity('purchase_order_revision')
@Index(['purchaseOrderId', 'revNo'], { unique: true })
export class PurchaseOrderRevision extends BaseEntity {
  @Column({ type: 'int' })
  purchaseOrderId: number;

  @Column({ type: 'int' })
  revNo: number;

  @Column({ type: 'jsonb' })
  snapshot: unknown;

  @Column({ type: 'varchar', length: 60, nullable: true })
  createdBy: string | null;
}
