import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { MasterQuery } from '../../common/pagination';
import { ItemDto } from './items.dto';
import { ItemsService } from './items.service';

@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Get()
  list(@Query() query: MasterQuery) {
    return this.items.list(query);
  }

  @Get('by-code/:code')
  byCode(@Param('code') code: string) {
    return this.items.getByCode(code);
  }

  /** Admin Utils > New Item */
  @Roles(...ADMIN_ONLY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: ItemDto) {
    return this.items.create(user, dto);
  }

  @Roles(...ADMIN_ONLY)
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ItemDto,
  ) {
    return this.items.update(user, id, dto);
  }
}
