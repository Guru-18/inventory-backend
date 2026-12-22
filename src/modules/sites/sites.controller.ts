import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { SiteDto } from './sites.dto';
import { SitesService } from './sites.service';

@Controller('sites')
export class SitesController {
  constructor(private readonly sites: SitesService) {}

  @Get()
  list() {
    return this.sites.list();
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.sites.get(id);
  }

  @Roles(...ADMIN_ONLY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: SiteDto) {
    return this.sites.save(user, dto);
  }

  @Roles(...ADMIN_ONLY)
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SiteDto,
  ) {
    return this.sites.save(user, dto, id);
  }
}
