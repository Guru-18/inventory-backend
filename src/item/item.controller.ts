import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ADMIN_ONLY } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { GetMasterDto } from '../utils/common/dto/get-master.dto';
import { ItemDto } from './dto/item.dto';
import { ItemService } from './item.service';

@Controller('items')
export class ItemController {
  constructor(private readonly items: ItemService) {}

  @Get()
  list(@Query() query: GetMasterDto) {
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
