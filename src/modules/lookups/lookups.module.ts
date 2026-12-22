import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { norm } from '../../common/text';
import { Lookup, LOOKUP_CATEGORIES } from './lookup.entity';

export class LookupDto {
  @IsIn(LOOKUP_CATEGORIES as unknown as string[]) category: string;
  @IsString() @MinLength(1) @MaxLength(1000) value: string;
}

/** Sentences printed as typed; everything else is upper-cased like the rest of the master data. */
const FREE_TEXT = ['GENERAL_TERM', 'PAYMENT_TERMS', 'FREIGHT_TERMS'];

@Injectable()
export class LookupsService {
  constructor(@InjectRepository(Lookup) private readonly repo: Repository<Lookup>, private readonly audit: AuditService) {}

  /** Global values + values for the user's working site (e.g. towers). */
  list(category: string, siteId: number) {
    return this.repo.find({
      where: [
        { category, siteId: 0, isActive: true },
        { category, siteId, isActive: true },
      ],
      order: category === 'GENERAL_TERM' ? { sortOrder: 'ASC', id: 'ASC' } : { sortOrder: 'ASC', value: 'ASC' },
    });
  }

  /** Towers belong to the working site; all other lists are shared by every site. Adding a removed value brings it back. */
  async create(user: AuthUser, dto: LookupDto) {
    const value = FREE_TEXT.includes(dto.category) ? dto.value.replace(/\s+/g, ' ').trim() : norm(dto.value);
    if (!value) throw new BadRequestException('Enter a value');
    const key = { category: dto.category, value, siteId: dto.category === 'TOWER' ? user.siteId : 0 };
    return this.repo.manager.transaction(async (em) => {
      const old = await em.getRepository(Lookup).findOneBy(key);
      const saved = await em.getRepository(Lookup).save(this.repo.create({ ...(old ?? {}), ...key, isActive: true }));
      await this.audit.log(em, user, 'lookup', saved.id, 'CREATE', null, key);
      return saved;
    });
  }

  async deactivate(user: AuthUser, id: number) {
    const row = await this.repo.findOneBy({ id });
    if (!row) throw new NotFoundException('Value not found');
    await this.repo.manager.transaction(async (em) => {
      await em.getRepository(Lookup).update(id, { isActive: false });
      await this.audit.log(em, user, 'lookup', id, 'DELETE', { category: row.category, value: row.value }, null);
    });
    return { ok: true };
  }
}

@Controller('lookups')
export class LookupsController {
  constructor(private readonly lookups: LookupsService) {}

  @Get('categories') categories() {
    return LOOKUP_CATEGORIES;
  }
  @Get() list(@Query('category') category: string, @CurrentUser() user: AuthUser) {
    return this.lookups.list(category, user.siteId);
  }
  @Roles(...ADMIN_ONLY) @Post() create(@CurrentUser() u: AuthUser, @Body() dto: LookupDto) {
    return this.lookups.create(u, dto);
  }
  @Roles(...ADMIN_ONLY) @Delete(':id') remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.lookups.deactivate(u, id);
  }
}

@Module({ imports: [TypeOrmModule.forFeature([Lookup])], controllers: [LookupsController], providers: [LookupsService] })
export class LookupsModule {}
