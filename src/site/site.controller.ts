import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ADMIN_ONLY } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { SiteDto } from './dto/site.dto';
import { SiteService } from './site.service';

@Controller('sites')
export class SiteController {
  constructor(private readonly sites: SiteService) {}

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
