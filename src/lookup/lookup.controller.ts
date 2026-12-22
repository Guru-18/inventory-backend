import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ADMIN_ONLY } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { LOOKUP_CATEGORIES } from '../utils/common/constants/lookup-categories';
import { LookupDto } from './dto/lookup.dto';
import { LookupService } from './lookup.service';

@Controller('lookups')
export class LookupController {
  constructor(private readonly lookups: LookupService) {}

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
