import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { GetReceiptDto } from '../receipt/dto/get-receipt.dto';
import { CreateIssueReturnDto } from './dto/create-issue-return.dto';
import { IssueReturnService } from './issue-return.service';

/**
 * Return > New / Edit: material given back to the site store. Scoped to the user's working site.
 */
@Controller('issue-returns')
export class IssueReturnController {
  constructor(private readonly returns: IssueReturnService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: GetReceiptDto) {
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
