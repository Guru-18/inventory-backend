import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { Site } from '../../site/entity/site.entity';
import { UserRole } from '../../utils/common/enum/user-role.enum';

@Entity('app_user')
export class User extends BaseEntity {
  @Index({ unique: true })
  @Column({ length: 60 })
  username: string;

  @Column({ length: 120, select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.USER })
  role: UserRole;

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
