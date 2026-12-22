import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean, IsOptional, IsString, Length, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { Roles } from '../../common/auth/roles.decorator';
import { norm } from '../../common/text';
import { Site } from './site.entity';

export class SiteDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @IsString() @Length(2, 2) stateCode?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() contactNo?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Injectable()
export class SitesService {
  constructor(@InjectRepository(Site) private readonly repo: Repository<Site>) {}
  list() {
    return this.repo.find({ order: { name: 'ASC' } });
  }
  async get(id: number) {
    const s = await this.repo.findOneBy({ id });
    if (!s) throw new NotFoundException('Site not found');
    return s;
  }
  create(dto: SiteDto) {
    return this.repo.save(this.repo.create({ ...dto, name: norm(dto.name) }));
  }
  async update(id: number, dto: Partial<SiteDto>) {
    await this.get(id);
    await this.repo.update(id, { ...dto, ...(dto.name ? { name: norm(dto.name) } : {}) });
    return this.get(id);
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
  @Roles(...ADMIN_ONLY) @Post() create(@Body() dto: SiteDto) {
    return this.sites.create(dto);
  }
  @Roles(...ADMIN_ONLY) @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: SiteDto) {
    return this.sites.update(id, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Site])],
  controllers: [SitesController],
  providers: [SitesService],
  exports: [SitesService],
})
export class SitesModule {}
