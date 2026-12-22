import { Body, Controller, Get, Module, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { PURCHASE } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { CancelPurchaseOrderDto, PurchaseOrderDto, PurchaseOrderListQuery } from './purchase-orders.dto';
import { PurchaseOrdersService } from './purchase-orders.service';

/** Purchase group of the ribbon: PURCHASER and ADMIN only (both may log in to any site). */
@Controller('purchase-orders')
@Roles(...PURCHASE)
export class PurchaseOrdersController {
  constructor(private readonly orders: PurchaseOrdersService) {}

  @Get() list(@CurrentUser() u: AuthUser, @Query() q: PurchaseOrderListQuery) {
    return this.orders.list(u.siteId, q);
  }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) {
    return this.orders.get(id);
  }
  @Get(':id/revisions') revisions(@Param('id', ParseIntPipe) id: number) {
    return this.orders.revisions(id);
  }
  @Get(':id/revisions/:revNo') revision(@Param('id', ParseIntPipe) id: number, @Param('revNo', ParseIntPipe) revNo: number) {
    return this.orders.revision(id, revNo);
  }
  @Post() create(@CurrentUser() u: AuthUser, @Body() dto: PurchaseOrderDto) {
    return this.orders.create(u, dto);
  }
  @Put(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: PurchaseOrderDto) {
    return this.orders.update(u, id, dto);
  }
  @Post(':id/cancel') cancel(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelPurchaseOrderDto) {
    return this.orders.cancel(u, id, dto.reason);
  }
}

@Module({ controllers: [PurchaseOrdersController], providers: [PurchaseOrdersService] })
export class PurchaseOrdersModule {}
