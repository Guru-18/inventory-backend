import {
  BadRequestException, Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param,
  ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { ILike, Repository } from 'typeorm';
import { isValidGstin } from '../../common/calc/receipt-calc';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { Roles } from '../../common/auth/roles.decorator';
import { Page, PageQuery } from '../../common/pagination';
import { norm } from '../../common/text';
import { Supplier, SupplierType } from './supplier.entity';

export class SupplierDto {
  @IsString() @MinLength(2) name: string;
  @IsEnum(SupplierType) type: SupplierType;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() contactNo?: string;
  @IsOptional() @IsString() mobileNo?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Injectable()
export class SuppliersService {
  constructor(@InjectRepository(Supplier) private readonly repo: Repository<Supplier>) {}

  async list(q: PageQuery): Promise<Page<Supplier>> {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 50;
    const where = q.q ? [{ name: ILike(`%${q.q}%`) }, { gstin: ILike(`%${q.q}%`) }] : undefined;
    const [items, total] = await this.repo.findAndCount({
      where, order: { name: 'ASC' }, skip: (page - 1) * pageSize, take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async get(id: number) {
    const s = await this.repo.findOneBy({ id });
    if (!s) throw new NotFoundException('Supplier not found');
    return s;
  }

  /** Port of FrmSupplier.frm: unique name, unique GSTIN, valid GSTIN format, state code from GSTIN. */
  async create(dto: SupplierDto) {
    const data = this.clean(dto);
    if (await this.repo.exist({ where: { name: data.name! } })) throw new ConflictException('Supplier name already exists');
    if (data.gstin && data.gstin !== 'CASH' && (await this.repo.exist({ where: { gstin: data.gstin } }))) {
      throw new ConflictException('A supplier with this GSTIN already exists');
    }
    return this.repo.save(this.repo.create(data));
  }

  async update(id: number, dto: Partial<SupplierDto>) {
    await this.get(id);
    await this.repo.update(id, this.clean(dto));
    return this.get(id);
  }

  private clean(dto: Partial<SupplierDto>): Partial<Supplier> {
    const out: Partial<Supplier> = { ...dto } as Partial<Supplier>;
    if (dto.name !== undefined) out.name = norm(dto.name);
    if (dto.gstin !== undefined) {
      const g = norm(dto.gstin);
      if (g && !isValidGstin(g)) throw new BadRequestException('Invalid GSTIN');
      out.gstin = g || null;
      out.stateCode = g && g !== 'CASH' ? g.slice(0, 2) : null;
    }
    return out;
  }
}

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}
  @Get() list(@Query() q: PageQuery) {
    return this.suppliers.list(q);
  }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) {
    return this.suppliers.get(id);
  }
  /** Admin Utils > New Supplier */
  @Roles(...ADMIN_ONLY) @Post() create(@Body() dto: SupplierDto) {
    return this.suppliers.create(dto);
  }
  @Roles(...ADMIN_ONLY) @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: SupplierDto) {
    return this.suppliers.update(id, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Supplier])],
  controllers: [SuppliersController],
  providers: [SuppliersService],
  exports: [SuppliersService],
})
export class SuppliersModule {}
