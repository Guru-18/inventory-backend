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
