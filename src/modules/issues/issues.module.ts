import { Body, Controller, Get, Module, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { StockModule } from '../stock/stock.module';
import { CreateIssueDto } from './issues.dto';
import { IssuesService } from './issues.service';

@Controller('issues')
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Roles(...REPORTS) @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: ReceiptListQuery) {
    return this.issues.list(u.siteId, q);
  }

  @Roles(...REPORTS) @Get(':slipNo')
  get(@CurrentUser() u: AuthUser, @Param('slipNo', ParseIntPipe) slipNo: number) {
    return this.issues.get(u.siteId, slipNo);
  }

  @Roles(...DATA_ENTRY) @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateIssueDto) {
    return this.issues.create(u, dto);
  }

  @Roles(...DATA_ENTRY) @Put(':slipNo')
  update(@CurrentUser() u: AuthUser, @Param('slipNo', ParseIntPipe) slipNo: number, @Body() dto: CreateIssueDto) {
    return this.issues.update(u, slipNo, dto);
  }
}

@Module({ imports: [StockModule], controllers: [IssuesController], providers: [IssuesService] })
export class IssuesModule {}
