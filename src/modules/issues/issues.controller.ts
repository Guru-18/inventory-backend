import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { CreateIssueDto } from './issues.dto';
import { IssuesService } from './issues.service';

@Controller('issues')
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ReceiptListQuery) {
    return this.issues.list(user.siteId, query);
  }

  @Roles(...REPORTS)
  @Get(':slipNo')
  get(@CurrentUser() user: AuthUser, @Param('slipNo', ParseIntPipe) slipNo: number) {
    return this.issues.get(user.siteId, slipNo);
  }

  @Roles(...DATA_ENTRY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateIssueDto) {
    return this.issues.create(user, dto);
  }

  @Roles(...DATA_ENTRY)
  @Put(':slipNo')
  update(
    @CurrentUser() user: AuthUser,
    @Param('slipNo', ParseIntPipe) slipNo: number,
    @Body() dto: CreateIssueDto,
  ) {
    return this.issues.update(user, slipNo, dto);
  }
}
