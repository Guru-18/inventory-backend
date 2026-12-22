import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { GetReceiptDto } from '../receipt/dto/get-receipt.dto';
import { CreateIssueDto } from './dto/create-issue.dto';
import { IssueService } from './issue.service';

@Controller('issues')
export class IssueController {
  constructor(private readonly issues: IssueService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: GetReceiptDto) {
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
