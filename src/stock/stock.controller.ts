import { Controller, Get, Param, Query } from '@nestjs/common';
import { PURCHASE, REPORTS } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { todayIst } from '../utils/helpers/text';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { GetLedgerDto } from './dto/get-ledger.dto';
import { GetStockDto } from './dto/get-stock.dto';
import { StockService } from './stock.service';

@Controller('stock')
@Roles(...REPORTS)
export class StockController {
  constructor(private readonly stock: StockService) {}

  @Get()
  list(@Query() query: GetStockDto, @CurrentUser() user: AuthUser) {
    const allSites = query.scope === 'all' && user.role !== UserRole.USER;
    return this.stock.stockAsOn(allSites ? null : user.siteId, query.asOn ?? todayIst(), query.q);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser, @Query('scope') scope?: string) {
    return this.stock.dashboard(
      scope === 'all' && user.role !== UserRole.USER ? null : user.siteId,
    );
  }

  @Get('item/:code')
  item(@Param('code') code: string, @CurrentUser() user: AuthUser) {
    return this.stock.itemBalance(user.siteId, code.toUpperCase());
  }

  @Get('item/:code/ledger')
  ledger(@Param('code') code: string, @Query() query: GetLedgerDto, @CurrentUser() user: AuthUser) {
    return this.stock.itemLedger(user.siteId, code.toUpperCase(), query.from, query.to);
  }

  @Roles(...PURCHASE, UserRole.VIEWER)
  @Get('item/:code/all-sites')
  allSites(@Param('code') code: string) {
    return this.stock.itemAcrossSites(code.toUpperCase());
  }
}
