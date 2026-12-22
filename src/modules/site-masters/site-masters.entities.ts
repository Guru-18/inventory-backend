import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/database/base.entity';

/** Petty contractor (Excel: STAFF_PC_name_<SITE>.xlsx [PCNAME$]). Shown as PC_NAME on issues. */
@Entity('contractor')
@Index(['siteId', 'name'], { unique: true })
export class Contractor extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ type: 'varchar', length: 40, nullable: true })
  code: string | null;

  @Column({ length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  gstinOrPan: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  ownerName: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  ownerContactNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  authorisedPerson: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  authorisedPersonContactNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email: string | null;

  @Column({ default: true })
  isActive: boolean;
}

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

/** Machines / vehicles on site (Excel: [VehicleDetails$]). Used by diesel issues. */
@Entity('vehicle')
@Index(['siteId', 'vehicleNo'], { unique: true })
export class Vehicle extends BaseEntity {
  @Column({ type: 'int' })
  siteId: number;

  @Column({ length: 40 })
  vehicleNo: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  machineType: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  owner: string | null;

  /** RENTAL or OWN */
  @Column({ type: 'varchar', length: 20, nullable: true })
  rentalOrOwn: string | null;

  @Column({ type: 'date', nullable: true })
  dateIn: string | null;

  @Column({ type: 'date', nullable: true })
  dateOut: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ default: true })
  isActive: boolean;
}
