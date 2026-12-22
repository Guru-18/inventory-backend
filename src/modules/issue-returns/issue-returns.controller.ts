import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { CreateIssueReturnDto } from './issue-returns.dto';
import { IssueReturnsService } from './issue-returns.service';

/**
 * Return > New / Edit: material given back to the site store. Scoped to the user's working site.
 */
@Controller('issue-returns')
export class IssueReturnsController {
  constructor(private readonly returns: IssueReturnsService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ReceiptListQuery) {
    return this.returns.list(user.siteId, query);
  }

  @Roles(...REPORTS)
  @Get(':slipNo')
  get(@CurrentUser() user: AuthUser, @Param('slipNo', ParseIntPipe) slipNo: number) {
    return this.returns.get(user.siteId, slipNo);
  }

  @Roles(...DATA_ENTRY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateIssueReturnDto) {
    return this.returns.create(user, dto);
  }

  @Roles(...DATA_ENTRY)
  @Put(':slipNo')
  update(
    @CurrentUser() user: AuthUser,
    @Param('slipNo', ParseIntPipe) slipNo: number,
    @Body() dto: CreateIssueReturnDto,
  ) {
    return this.returns.update(user, slipNo, dto);
  }
}
