import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { LOOKUP_CATEGORIES } from './lookup.entity';
import { LookupDto } from './lookups.dto';
import { LookupsService } from './lookups.service';

@Controller('lookups')
export class LookupsController {
  constructor(private readonly lookups: LookupsService) {}

  @Get('categories')
  categories() {
    return LOOKUP_CATEGORIES;
  }

  @Get()
  list(@Query('category') category: string, @CurrentUser() user: AuthUser) {
    return this.lookups.list(category, user.siteId);
  }

  @Roles(...ADMIN_ONLY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: LookupDto) {
    return this.lookups.create(user, dto);
  }

  @Roles(...ADMIN_ONLY)
  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.lookups.deactivate(user, id);
  }
}
