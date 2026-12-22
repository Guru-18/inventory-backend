import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';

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
