import {
  Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';
import { ILike, Repository } from 'typeorm';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { Roles } from '../../common/auth/roles.decorator';
import { Page, PageQuery } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { Item } from './item.entity';

export class ItemDto {
  @IsString() @MinLength(2) code: string;
  @IsString() @MinLength(2) description: string;
  @IsString() unit: string;
  @IsOptional() @IsString() unit1?: string;
  @IsOptional() @IsNumber() conversion1?: number;
  @IsOptional() @IsNumber() conversion2?: number;
  @IsOptional() @IsNumber() gstRate?: number;
  @IsOptional() @IsString() hsnCode?: string;
  @IsOptional() @IsString() materialHead?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Injectable()
export class ItemsService {
  constructor(@InjectRepository(Item) private readonly repo: Repository<Item>) {}

  async list(q: PageQuery): Promise<Page<Item>> {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 50;
    const where = q.q
      ? [{ code: ILike(`%${q.q}%`) }, { description: ILike(`%${q.q}%`) }]
      : undefined;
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

  async create(dto: ItemDto) {
    const code = norm(dto.code);
    if (await this.repo.exist({ where: { code } })) throw new ConflictException('Item code already exists');
    return this.repo.save(this.repo.create(this.clean({ ...dto, code })));
  }

  async update(id: number, dto: Partial<ItemDto>) {
    if (!(await this.repo.exist({ where: { id } }))) throw new NotFoundException();
    await this.repo.update(id, this.clean(dto));
    return this.repo.findOneByOrFail({ id });
  }

  private clean(dto: Partial<ItemDto>): Partial<Item> {
    const out: Partial<Item> = { ...dto } as Partial<Item>;
    if (dto.code !== undefined) out.code = norm(dto.code);
    if (dto.description !== undefined) out.description = norm(dto.description);
    if (dto.unit !== undefined) out.unit = norm(dto.unit);
    if (dto.unit1 !== undefined) out.unit1 = normOrNull(dto.unit1);
    if (dto.materialHead !== undefined) out.materialHead = normOrNull(dto.materialHead);
    return out;
  }
}

@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}
  @Get() list(@Query() q: PageQuery) {
    return this.items.list(q);
  }
  @Get('by-code/:code') byCode(@Param('code') code: string) {
    return this.items.getByCode(code);
  }
  /** Admin Utils > New Item */
  @Roles(...ADMIN_ONLY) @Post() create(@Body() dto: ItemDto) {
    return this.items.create(dto);
  }
  @Roles(...ADMIN_ONLY) @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: ItemDto) {
    return this.items.update(id, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Item])],
  controllers: [ItemsController],
  providers: [ItemsService],
  exports: [ItemsService],
})
export class ItemsModule {}
