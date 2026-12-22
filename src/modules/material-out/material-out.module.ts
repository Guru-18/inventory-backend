import { Body, Controller, Get, Module, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { StockModule } from '../stock/stock.module';
import { CreateMaterialOutDto } from './material-out.dto';
import { MaterialOutService } from './material-out.service';

/** MON > New / Edit / View: material leaving the site. Scoped to the user's working site. */
@Controller('material-out')
export class MaterialOutController {
  constructor(private readonly mon: MaterialOutService) {}

  @Roles(...REPORTS) @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: ReceiptListQuery) {
    return this.mon.list(u.siteId, q);
  }

  @Roles(...REPORTS) @Get(':monNo')
  get(@CurrentUser() u: AuthUser, @Param('monNo', ParseIntPipe) monNo: number) {
    return this.mon.get(u.siteId, monNo);
  }

  @Roles(...DATA_ENTRY) @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateMaterialOutDto) {
    return this.mon.create(u, dto);
  }

  @Roles(...DATA_ENTRY) @Put(':monNo')
  update(@CurrentUser() u: AuthUser, @Param('monNo', ParseIntPipe) monNo: number, @Body() dto: CreateMaterialOutDto) {
    return this.mon.update(u, monNo, dto);
  }
}

@Module({ imports: [StockModule], controllers: [MaterialOutController], providers: [MaterialOutService] })
export class MaterialOutModule {}
