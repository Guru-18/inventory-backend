import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { GetMasterDto } from '../utils/common/dto/get-master.dto';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { norm, normOrNull } from '../utils/helpers/text';
import { Item } from './entity/item.entity';
import { ItemDto } from './dto/item.dto';

@Injectable()
export class ItemService {
  constructor(
    @InjectRepository(Item) private readonly repo: Repository<Item>,
    private readonly audit: AuditService,
  ) {}

  async list(query: GetMasterDto): Promise<PaginationResponse<Item>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const activeFilter = query.active ? { isActive: true } : {};
    // A list of conditions means OR: the text may be in either field.
    const where = query.q
      ? [
          { code: ILike(`%${query.q}%`), ...activeFilter },
          { description: ILike(`%${query.q}%`), ...activeFilter },
        ]
      : activeFilter;
    const [items, total] = await this.repo.findAndCount({
      where,
      order: { description: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async getByCode(code: string) {
    const item = await this.repo.findOneBy({ code: norm(code) });
    if (!item) throw new NotFoundException(`Item ${code} not found`);
    return item;
  }

  async create(user: AuthUser, dto: ItemDto) {
    const code = norm(dto.code);
    if (await this.repo.exist({ where: { code } })) {
      throw new ConflictException('Item code already exists');
    }
    return this.repo.manager.transaction(async (manager) => {
      const saved = await manager
        .getRepository(Item)
        .save(this.repo.create(this.clean({ ...dto, code })));
      await this.audit.log(manager, user, 'item', saved.id, 'CREATE', null, { ...dto });
      return saved;
    });
  }

  async update(user: AuthUser, id: number, dto: ItemDto) {
    const before = await this.repo.findOneBy({ id });
    if (!before) throw new NotFoundException('Item not found');
    // Documents and stock are linked by item code, so a changed code would cut an item off from
    // its history.
    if (norm(dto.code) !== before.code) {
      throw new ConflictException(
        'The item code cannot be changed. Make the item inactive and add a new one.',
      );
    }
    return this.repo.manager.transaction(async (manager) => {
      await manager.getRepository(Item).update(id, this.clean(dto));
      await this.audit.log(manager, user, 'item', id, 'UPDATE', before, { ...dto });
      return manager.getRepository(Item).findOneByOrFail({ id });
    });
  }

  private clean(dto: Partial<ItemDto>): Partial<Item> {
    const out: Partial<Item> = { ...dto } as Partial<Item>;
    if (dto.code !== undefined) out.code = norm(dto.code);
    if (dto.description !== undefined) out.description = norm(dto.description);
    if (dto.unit !== undefined) out.unit = norm(dto.unit);
    if (dto.unit1 !== undefined) out.unit1 = normOrNull(dto.unit1);
    if (dto.hsnCode !== undefined) out.hsnCode = normOrNull(dto.hsnCode);
    if (dto.materialHead !== undefined) out.materialHead = normOrNull(dto.materialHead);
    return out;
  }
}
