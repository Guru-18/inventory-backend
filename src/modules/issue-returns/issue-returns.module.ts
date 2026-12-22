import { Body, Controller, Get, Module, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { CreateIssueReturnDto } from './issue-returns.dto';
import { IssueReturnsService } from './issue-returns.service';

/** Return > New / Edit: material given back to the site store. Scoped to the user's working site. */
@Controller('issue-returns')
export class IssueReturnsController {
  constructor(private readonly returns: IssueReturnsService) {}

  @Roles(...REPORTS) @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: ReceiptListQuery) {
    return this.returns.list(u.siteId, q);
  }

  @Roles(...REPORTS) @Get(':slipNo')
  get(@CurrentUser() u: AuthUser, @Param('slipNo', ParseIntPipe) slipNo: number) {
    return this.returns.get(u.siteId, slipNo);
  }

  @Roles(...DATA_ENTRY) @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateIssueReturnDto) {
    return this.returns.create(u, dto);
  }

  @Roles(...DATA_ENTRY) @Put(':slipNo')
  update(@CurrentUser() u: AuthUser, @Param('slipNo', ParseIntPipe) slipNo: number, @Body() dto: CreateIssueReturnDto) {
    return this.returns.update(u, slipNo, dto);
  }
}

@Module({ controllers: [IssueReturnsController], providers: [IssueReturnsService] })
export class IssueReturnsModule {}
