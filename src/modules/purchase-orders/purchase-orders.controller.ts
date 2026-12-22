import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { PURCHASE } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import {
  CancelPurchaseOrderDto,
  PurchaseOrderDto,
  PurchaseOrderListQuery,
} from './purchase-orders.dto';
import { PurchaseOrdersService } from './purchase-orders.service';

/** Purchase group of the ribbon: PURCHASER and ADMIN only (both may log in to any site). */
@Controller('purchase-orders')
@Roles(...PURCHASE)
export class PurchaseOrdersController {
  constructor(private readonly orders: PurchaseOrdersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: PurchaseOrderListQuery) {
    return this.orders.list(user.siteId, query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.orders.get(id);
  }

  @Get(':id/revisions')
  revisions(@Param('id', ParseIntPipe) id: number) {
    return this.orders.revisions(id);
  }

  @Get(':id/revisions/:revNo')
  revision(@Param('id', ParseIntPipe) id: number, @Param('revNo', ParseIntPipe) revNo: number) {
    return this.orders.revision(id, revNo);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: PurchaseOrderDto) {
    return this.orders.create(user, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PurchaseOrderDto,
  ) {
    return this.orders.update(user, id, dto);
  }

  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelPurchaseOrderDto,
  ) {
    return this.orders.cancel(user, id, dto.reason);
  }
}
