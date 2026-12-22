import { Controller, Get, Param, Query } from '@nestjs/common';
import { PURCHASE, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { todayIst } from '../../common/text';
import { Role } from '../users/user.entity';
import { LedgerQuery, StockQuery } from './stock.dto';
import { StockService } from './stock.service';

@Controller('stock')
@Roles(...REPORTS)
export class StockController {
  constructor(private readonly stock: StockService) {}

  @Get()
  list(@Query() query: StockQuery, @CurrentUser() user: AuthUser) {
    const allSites = query.scope === 'all' && user.role !== Role.USER;
    return this.stock.stockAsOn(allSites ? null : user.siteId, query.asOn ?? todayIst(), query.q);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser, @Query('scope') scope?: string) {
    return this.stock.dashboard(scope === 'all' && user.role !== Role.USER ? null : user.siteId);
  }

  @Get('item/:code')
  item(@Param('code') code: string, @CurrentUser() user: AuthUser) {
    return this.stock.itemBalance(user.siteId, code.toUpperCase());
  }

  @Get('item/:code/ledger')
  ledger(@Param('code') code: string, @Query() query: LedgerQuery, @CurrentUser() user: AuthUser) {
    return this.stock.itemLedger(user.siteId, code.toUpperCase(), query.from, query.to);
  }

  @Roles(...PURCHASE, Role.VIEWER)
  @Get('item/:code/all-sites')
  allSites(@Param('code') code: string) {
    return this.stock.itemAcrossSites(code.toUpperCase());
  }
}
