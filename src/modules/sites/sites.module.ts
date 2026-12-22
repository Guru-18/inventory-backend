import {
  BadRequestException, Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Patch, Post,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { Not, Repository } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { isValidGstin } from '../../common/calc/receipt-calc';
import { norm, normOrNull } from '../../common/text';
import { Site } from './site.entity';

export class SiteDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() state?: string;
  /** Decides CGST/SGST vs IGST. */
  @IsOptional() @Matches(/^[0-3][0-9]$/, { message: 'State code must be the 2 digits of the GST state, e.g. 06' }) stateCode?: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() contactNo?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() billingAddress?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Injectable()
export class SitesService {
  constructor(@InjectRepository(Site) private readonly repo: Repository<Site>, private readonly audit: AuditService) {}

  list() {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  async get(id: number) {
    const s = await this.repo.findOneBy({ id });
    if (!s) throw new NotFoundException('Site not found');
    return s;
  }

  async save(user: AuthUser, dto: SiteDto, id?: number) {
    const before = id ? await this.get(id) : null;
    const name = norm(dto.name), gstin = normOrNull(dto.gstin);
    if (gstin && !isValidGstin(gstin)) throw new BadRequestException('Invalid GSTIN');
    if (gstin && dto.stateCode && gstin.slice(0, 2) !== dto.stateCode) throw new BadRequestException('The GSTIN and the state code are of different states');
    if (await this.repo.exist({ where: { name, id: Not(id ?? 0) } })) throw new ConflictException('A site with this name already exists');
    if (id === user.siteId && dto.isActive === false) throw new BadRequestException('You are logged in to this site. Log in to another site to make it inactive.');
    return this.repo.manager.transaction(async (em) => {
      const saved = await em.getRepository(Site).save(this.repo.create({
        ...(before ?? {}), name, gstin, state: dto.state?.trim() || null, stateCode: dto.stateCode ?? null,
        contactPerson: normOrNull(dto.contactPerson), contactNo: dto.contactNo?.trim() || null,
        address: dto.address?.trim() || null, billingAddress: dto.billingAddress?.trim() || null, isActive: dto.isActive ?? true,
      }));
      await this.audit.log(em, user, 'site', saved.id, before ? 'UPDATE' : 'CREATE', before, { ...dto });
      return saved;
    });
  }
}

@Controller('sites')
export class SitesController {
  constructor(private readonly sites: SitesService) {}

  @Get() list() {
    return this.sites.list();
  }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) {
    return this.sites.get(id);
  }
  @Roles(...ADMIN_ONLY) @Post() create(@CurrentUser() u: AuthUser, @Body() dto: SiteDto) {
    return this.sites.save(u, dto);
  }
  @Roles(...ADMIN_ONLY) @Patch(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: SiteDto) {
    return this.sites.save(u, dto, id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Site])],
  controllers: [SitesController],
  providers: [SitesService],
  exports: [SitesService],
})
export class SitesModule {}
