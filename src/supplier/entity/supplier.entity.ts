import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../utils/database/base.entity';
import { SupplierType } from '../../utils/common/enum/supplier-type.enum';

@Entity('supplier')
export class Supplier extends BaseEntity {
  @Index({ unique: true })
  @Column({ length: 200 })
  name: string;

  @Column({ type: 'enum', enum: SupplierType, default: SupplierType.SUPPLIER })
  type: SupplierType;

  @Index()
  @Column({ type: 'varchar', length: 15, nullable: true })
  gstin: string | null;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  state: string | null;

  @Column({ type: 'varchar', length: 2, nullable: true })
  stateCode: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  contactPerson: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  contactNo: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  mobileNo: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email: string | null;

  @Column({ default: true })
  isActive: boolean;
}
