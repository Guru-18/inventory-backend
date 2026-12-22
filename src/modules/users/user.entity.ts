import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';
import { Site } from '../sites/site.entity';

/**
 * Roles from the legacy login (loginform.frm) and ribbon (customUI14.xml):
 * USER      - data entry for ONE site (must match the site they are assigned to)
 * PURCHASER - purchase orders, item stock, rate ledger, reports; any site
 * VIEWER    - reports only; any site
 * ADMIN     - everything incl. masters and users; any site
 */
export enum Role {
  ADMIN = 'ADMIN',
  USER = 'USER',
  PURCHASER = 'PURCHASER',
  VIEWER = 'VIEWER',
}

@Entity('app_user')
export class User extends BaseEntity {
  @Index({ unique: true })
  @Column({ length: 60 })
  username: string;

  @Column({ length: 120, select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: Role, default: Role.USER })
  role: Role;

  /** Home site. Required for USER; optional for other roles. */
  @ManyToOne(() => Site, { nullable: true, eager: true })
  site: Site | null;

  @Column({ type: 'int', nullable: true })
  siteId: number | null;

  /** Legacy userinfo.validupto - account expiry. */
  @Column({ type: 'date', nullable: true })
  validUpto: string | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;
}
