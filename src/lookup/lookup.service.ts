import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { norm } from '../utils/helpers/text';
import { Lookup } from './entity/lookup.entity';
import { LookupDto } from './dto/lookup.dto';

/** Sentences printed as typed; everything else is upper-cased like the rest of the master data. */
const FREE_TEXT = ['GENERAL_TERM', 'PAYMENT_TERMS', 'FREIGHT_TERMS'];

@Injectable()
export class LookupService {
  constructor(
    @InjectRepository(Lookup) private readonly repo: Repository<Lookup>,
    private readonly audit: AuditService,
  ) {}

  /** Global values + values for the user's working site (e.g. towers). */
  list(category: string, siteId: number) {
    return this.repo.find({
      where: [
        { category, siteId: 0, isActive: true },
        { category, siteId, isActive: true },
      ],
      order:
        category === 'GENERAL_TERM'
          ? { sortOrder: 'ASC', id: 'ASC' }
          : { sortOrder: 'ASC', value: 'ASC' },
    });
  }

  /**
   * Towers belong to the working site; all other lists are shared by every site. Adding a removed
   * value brings it back.
   */
  async create(user: AuthUser, dto: LookupDto) {
    const value = FREE_TEXT.includes(dto.category)
      ? dto.value.replace(/\s+/g, ' ').trim()
      : norm(dto.value);
    if (!value) throw new BadRequestException('Enter a value');
    const key = {
      category: dto.category,
      value,
      siteId: dto.category === 'TOWER' ? user.siteId : 0,
    };
    return this.repo.manager.transaction(async (manager) => {
      const old = await manager.getRepository(Lookup).findOneBy(key);
      const saved = await manager
        .getRepository(Lookup)
        .save(this.repo.create({ ...(old ?? {}), ...key, isActive: true }));
      await this.audit.log(manager, user, 'lookup', saved.id, 'CREATE', null, key);
      return saved;
    });
  }

  async deactivate(user: AuthUser, id: number) {
    const row = await this.repo.findOneBy({ id });
    if (!row) throw new NotFoundException('Value not found');
    await this.repo.manager.transaction(async (manager) => {
      await manager.getRepository(Lookup).update(id, { isActive: false });
      await this.audit.log(
        manager,
        user,
        'lookup',
        id,
        'DELETE',
        { category: row.category, value: row.value },
        null,
      );
    });
    return { ok: true };
  }
}
