import { Body, Controller, Delete, Get, Injectable, Module, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsIn, IsInt, IsOptional, IsString, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { norm } from '../../common/text';
import { Lookup, LOOKUP_CATEGORIES } from './lookup.entity';

export class LookupDto {
  @IsIn(LOOKUP_CATEGORIES as unknown as string[]) category: string;
  @IsString() @MinLength(1) value: string;
  @IsOptional() @IsInt() siteId?: number;
}

@Injectable()
export class LookupsService {
  constructor(@InjectRepository(Lookup) private readonly repo: Repository<Lookup>) {}

  /** Global values + values for the user's working site (e.g. towers). */
  list(category: string, siteId: number) {
    return this.repo.find({
      where: [
        { category, siteId: 0, isActive: true },
        { category, siteId, isActive: true },
      ],
      order: { sortOrder: 'ASC', value: 'ASC' },
    });
  }

  create(dto: LookupDto) {
    return this.repo.save(this.repo.create({ category: dto.category, value: norm(dto.value), siteId: dto.siteId ?? 0 }));
  }

  async deactivate(id: number) {
    await this.repo.update(id, { isActive: false });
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
  @Roles(...ADMIN_ONLY) @Post() create(@Body() dto: LookupDto) {
    return this.lookups.create(dto);
  }
  @Roles(...ADMIN_ONLY) @Delete(':id') remove(@Param('id', ParseIntPipe) id: number) {
    return this.lookups.deactivate(id);
  }
}

@Module({ imports: [TypeOrmModule.forFeature([Lookup])], controllers: [LookupsController], providers: [LookupsService] })
export class LookupsModule {}
