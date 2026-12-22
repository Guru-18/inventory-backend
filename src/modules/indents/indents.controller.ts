import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { Role } from '../users/user.entity';
import { CreateIndentDto, IndentListQuery, IndentStatusDto } from './indents.dto';
import { IndentsService } from './indents.service';

@Controller('indents')
export class IndentsController {
  constructor(private readonly indents: IndentsService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: IndentListQuery) {
    return this.indents.list(user.siteId, query);
  }

  @Roles(...REPORTS)
  @Get(':indentNo')
  get(@CurrentUser() user: AuthUser, @Param('indentNo') indentNo: string) {
    return this.indents.get(user.siteId, indentNo);
  }

  @Roles(...DATA_ENTRY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateIndentDto) {
    return this.indents.create(user, dto);
  }

  @Roles(...DATA_ENTRY)
  @Put(':indentNo')
  update(
    @CurrentUser() user: AuthUser,
    @Param('indentNo') indentNo: string,
    @Body() dto: CreateIndentDto,
  ) {
    return this.indents.update(user, indentNo, dto);
  }

  /** The purchaser marks an indent as ordered / closed too. */
  @Roles(...DATA_ENTRY, Role.PURCHASER)
  @Patch(':indentNo/status')
  setStatus(
    @CurrentUser() user: AuthUser,
    @Param('indentNo') indentNo: string,
    @Body() dto: IndentStatusDto,
  ) {
    return this.indents.setStatus(user, indentNo, dto.status);
  }
}
