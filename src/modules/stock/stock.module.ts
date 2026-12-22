import { Controller, Get, Module, Param, Query } from '@nestjs/common';
import { IsDateString, IsOptional, IsString } from 'class-validator';
import { PURCHASE, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { Role } from '../users/user.entity';
import { todayIst } from '../../common/text';
import { StockService } from './stock.service';

class StockQuery {
  @IsOptional() @IsDateString() asOn?: string;
  @IsOptional() @IsString() q?: string;
  /** 'all' = every site (ADMIN / PURCHASER / VIEWER only) */
  @IsOptional() @IsString() scope?: string;
}

class LedgerQuery {
  @IsDateString() from: string;
  @IsDateString() to: string;
}

@Controller('stock')
@Roles(...REPORTS)
export class StockController {
  constructor(private readonly stock: StockService) {}

  @Get()
  list(@Query() q: StockQuery, @CurrentUser() u: AuthUser) {
    const allSites = q.scope === 'all' && u.role !== Role.USER;
    return this.stock.stockAsOn(allSites ? null : u.siteId, q.asOn ?? todayIst(), q.q);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() u: AuthUser, @Query('scope') scope?: string) {
    return this.stock.dashboard(scope === 'all' && u.role !== Role.USER ? null : u.siteId);
  }

  @Get('item/:code')
  item(@Param('code') code: string, @CurrentUser() u: AuthUser) {
    return this.stock.itemBalance(u.siteId, code.toUpperCase());
  }

  @Get('item/:code/ledger')
  ledger(@Param('code') code: string, @Query() q: LedgerQuery, @CurrentUser() u: AuthUser) {
    return this.stock.itemLedger(u.siteId, code.toUpperCase(), q.from, q.to);
  }

  @Roles(...PURCHASE, Role.VIEWER)
  @Get('item/:code/all-sites')
  allSites(@Param('code') code: string) {
    return this.stock.itemAcrossSites(code.toUpperCase());
  }
}

@Module({ controllers: [StockController], providers: [StockService], exports: [StockService] })
export class StockModule {}
