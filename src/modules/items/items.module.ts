import {
  Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { ILike, Repository } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { MasterQuery, Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { Item } from './item.entity';

export class ItemDto {
  @IsString() @MinLength(2) code: string;
  @IsString() @MinLength(2) description: string;
  @IsString() @MinLength(1) unit: string;
  @IsOptional() @IsString() unit1?: string;
  @IsOptional() @IsNumber() @Min(0) conversion1?: number;
  @IsOptional() @IsNumber() @Min(0) conversion2?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) gstRate?: number;
  @IsOptional() @IsString() hsnCode?: string;
  @IsOptional() @IsString() materialHead?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Injectable()
export class ItemsService {
  constructor(@InjectRepository(Item) private readonly repo: Repository<Item>, private readonly audit: AuditService) {}

  async list(q: MasterQuery): Promise<Page<Item>> {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 50;
    const only = q.active ? { isActive: true } : {};
    const where = q.q ? [{ code: ILike(`%${q.q}%`), ...only }, { description: ILike(`%${q.q}%`), ...only }] : only;
    const [items, total] = await this.repo.findAndCount({
      where, order: { description: 'ASC' }, skip: (page - 1) * pageSize, take: pageSize,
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
    if (await this.repo.exist({ where: { code } })) throw new ConflictException('Item code already exists');
    return this.repo.manager.transaction(async (em) => {
      const saved = await em.getRepository(Item).save(this.repo.create(this.clean({ ...dto, code })));
      await this.audit.log(em, user, 'item', saved.id, 'CREATE', null, { ...dto });
      return saved;
    });
  }

  async update(user: AuthUser, id: number, dto: ItemDto) {
    const before = await this.repo.findOneBy({ id });
    if (!before) throw new NotFoundException('Item not found');
    // Documents and stock are linked by item code, so a changed code would cut an item off from its history.
    if (norm(dto.code) !== before.code) throw new ConflictException('The item code cannot be changed. Make the item inactive and add a new one.');
    return this.repo.manager.transaction(async (em) => {
      await em.getRepository(Item).update(id, this.clean(dto));
      await this.audit.log(em, user, 'item', id, 'UPDATE', before, { ...dto });
      return em.getRepository(Item).findOneByOrFail({ id });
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

@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}
  @Get() list(@Query() q: MasterQuery) {
    return this.items.list(q);
  }
  @Get('by-code/:code') byCode(@Param('code') code: string) {
    return this.items.getByCode(code);
  }
  /** Admin Utils > New Item */
  @Roles(...ADMIN_ONLY) @Post() create(@CurrentUser() u: AuthUser, @Body() dto: ItemDto) {
    return this.items.create(u, dto);
  }
  @Roles(...ADMIN_ONLY) @Patch(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ItemDto) {
    return this.items.update(u, id, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Item])],
  controllers: [ItemsController],
  providers: [ItemsService],
  exports: [ItemsService],
})
export class ItemsModule {}
