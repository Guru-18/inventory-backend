import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { PURCHASE } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { CancelPurchaseOrderDto } from './dto/cancel-purchase-order.dto';
import { PurchaseOrderDto } from './dto/purchase-order.dto';
import { GetPurchaseOrderDto } from './dto/get-purchase-order.dto';
import { PurchaseOrderService } from './purchase-order.service';

/** Purchase group of the ribbon: PURCHASER and ADMIN only (both may log in to any site). */
@Controller('purchase-orders')
@Roles(...PURCHASE)
export class PurchaseOrderController {
  constructor(private readonly orders: PurchaseOrderService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: GetPurchaseOrderDto) {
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
