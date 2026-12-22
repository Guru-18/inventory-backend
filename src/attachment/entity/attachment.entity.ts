import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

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
