import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Per-site running numbers (RV_NO, MON_NO, ISSUE_SLIP_NO, RETURN_SLIP_NO, IND-xxxx). Replaces
 * SELECT MAX(..)+1.
 */
@Entity('document_counter')
@Index(['siteId', 'docType'], { unique: true })
export class DocumentCounter {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  siteId: number;

  @Column({ length: 30 })
  docType: string;

  @Column({ type: 'int', default: 0 })
  lastNo: number;
}
