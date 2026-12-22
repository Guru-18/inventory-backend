import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityTarget, Not } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { Contractor } from './entity/contractor.entity';
import { Staff } from './entity/staff.entity';
import { Vehicle } from './entity/vehicle.entity';

type SiteMaster = Contractor | Staff | Vehicle;

/**
 * Contractors (PC names), staff, vehicles/machines of the working site. Inactive ones are kept for
 * old documents.
 */
@Injectable()
export class SiteMasterService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  list<T extends SiteMaster>(entity: EntityTarget<T>, key: string, user: AuthUser, all?: string) {
    return this.dataSource.getRepository(entity).find({
      where: { siteId: user.siteId, ...(all ? {} : { isActive: true }) },
      order: { [key]: 'ASC' },
    } as object);
  }

  async save<T extends SiteMaster>(
    entity: EntityTarget<T>,
    name: string,
    key: string,
    user: AuthUser,
    data: object,
    id?: number,
  ) {
    const repo = this.dataSource.getRepository(entity);
    const before = id ? await repo.findOneBy({ id, siteId: user.siteId } as object) : null;
    if (id && !before) throw new NotFoundException(`This ${name} was not found at this site`);
    const value = (data as Record<string, unknown>)[key];
    if (
      await repo.exist({ where: { siteId: user.siteId, [key]: value, id: Not(id ?? 0) } } as object)
    ) {
      throw new ConflictException(`${value} already exists at this site`);
    }
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager
        .getRepository(entity)
        .save({ ...(before ?? {}), ...data, siteId: user.siteId } as never);
      await this.audit.log(
        manager,
        user,
        name,
        (saved as unknown as SiteMaster).id,
        before ? 'UPDATE' : 'CREATE',
        before,
        data,
      );
      return saved;
    });
  }
}
