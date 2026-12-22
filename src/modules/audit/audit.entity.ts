import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Change log (replaces the hidden [Log] sheet + clsControlWatcher / SaveWithChangeLog). */
@Entity('audit_log')
@Index(['entity', 'entityId'])
export class AuditLog {
  @PrimaryGeneratedColumn()
  id: number;

  @CreateDateColumn({ type: 'timestamptz' })
  at: Date;

  @Column({ type: 'varchar', length: 60, nullable: true })
  username: string | null;

  @Column({ type: 'int', nullable: true })
  siteId: number | null;

  @Column({ length: 60 })
  entity: string;

  @Column({ type: 'int', nullable: true })
  entityId: number | null;

  /** CREATE | UPDATE | DELETE | LOGIN | LOGOUT */
  @Column({ length: 20 })
  action: string;

  @Column({ type: 'jsonb', nullable: true })
  before: unknown;

  @Column({ type: 'jsonb', nullable: true })
  after: unknown;
}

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

/** Scanned bill / invoice PDF linked to a document (replaces MRN_PDF_<SITE>.xlsx [PDFMap$]). */
@Entity('attachment')
@Index(['entity', 'entityId'])
export class Attachment {
  @PrimaryGeneratedColumn()
  id: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ length: 60 })
  entity: string;

  @Column({ type: 'int' })
  entityId: number;

  @Column({ length: 260 })
  fileName: string;

  @Column({ length: 500 })
  storagePath: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  uploadedBy: string | null;
}
