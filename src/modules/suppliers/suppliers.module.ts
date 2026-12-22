import {
  BadRequestException, Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param,
  ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { ILike, Not, Repository } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { isValidGstin } from '../../common/calc/receipt-calc';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { MasterQuery, Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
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
  constructor(@InjectRepository(Supplier) private readonly repo: Repository<Supplier>, private readonly audit: AuditService) {}

  async list(q: MasterQuery): Promise<Page<Supplier>> {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 50;
    const only = q.active ? { isActive: true } : {};
    const where = q.q ? [{ name: ILike(`%${q.q}%`), ...only }, { gstin: ILike(`%${q.q}%`), ...only }] : only;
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
  async create(user: AuthUser, dto: SupplierDto) {
    const data = this.clean(dto);
    await this.checkUnique(data);
    return this.repo.manager.transaction(async (em) => {
      const saved = await em.getRepository(Supplier).save(this.repo.create(data));
      await this.audit.log(em, user, 'supplier', saved.id, 'CREATE', null, { ...dto });
      return saved;
    });
  }

  async update(user: AuthUser, id: number, dto: SupplierDto) {
    const before = await this.get(id);
    const data = this.clean(dto, before.gstin);
    await this.checkUnique({ name: data.name === before.name ? undefined : data.name, gstin: data.gstin === before.gstin ? null : data.gstin }, id);
    await this.repo.manager.transaction(async (em) => {
      await em.getRepository(Supplier).update(id, data);
      await this.audit.log(em, user, 'supplier', id, 'UPDATE', before, { ...dto });
    });
    return this.get(id);
  }

  private async checkUnique({ name, gstin }: Partial<Supplier>, exceptId = 0) {
    const id = Not(exceptId);
    if (name && (await this.repo.exist({ where: { name, id } }))) throw new ConflictException('Supplier name already exists');
    if (gstin && gstin !== 'CASH' && (await this.repo.exist({ where: { gstin, id } }))) {
      throw new ConflictException('A supplier with this GSTIN already exists');
    }
  }

  /** An imported GSTIN with a wrong format may stay until someone changes it. */
  private clean(dto: Partial<SupplierDto>, savedGstin?: string | null): Partial<Supplier> {
    const out: Partial<Supplier> = { ...dto } as Partial<Supplier>;
    if (dto.name !== undefined) out.name = norm(dto.name);
    if (dto.gstin !== undefined) {
      const g = norm(dto.gstin);
      if (g && g !== savedGstin && !isValidGstin(g)) throw new BadRequestException('Invalid GSTIN');
      out.gstin = g || null;
      out.stateCode = g && g !== 'CASH' ? g.slice(0, 2) : null;
    }
    for (const k of ['state', 'contactPerson'] as const) if (dto[k] !== undefined) out[k] = normOrNull(dto[k]);
    for (const k of ['address', 'contactNo', 'mobileNo', 'email'] as const) if (dto[k] !== undefined) out[k] = dto[k]?.trim() || null;
    return out;
  }
}

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}
  @Get() list(@Query() q: MasterQuery) {
    return this.suppliers.list(q);
  }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) {
    return this.suppliers.get(id);
  }
  /** Admin Utils > New Supplier */
  @Roles(...ADMIN_ONLY) @Post() create(@CurrentUser() u: AuthUser, @Body() dto: SupplierDto) {
    return this.suppliers.create(u, dto);
  }
  @Roles(...ADMIN_ONLY) @Patch(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: SupplierDto) {
    return this.suppliers.update(u, id, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Supplier])],
  controllers: [SuppliersController],
  providers: [SuppliersService],
  exports: [SuppliersService],
})
export class SuppliersModule {}
