import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { CreateIndentDto } from './dto/create-indent.dto';
import { GetIndentDto } from './dto/get-indent.dto';
import { UpdateIndentStatusDto } from './dto/update-indent-status.dto';
import { IndentService } from './indent.service';

@Controller('indents')
export class IndentController {
  constructor(private readonly indents: IndentService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: GetIndentDto) {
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
  @Roles(...DATA_ENTRY, UserRole.PURCHASER)
  @Patch(':indentNo/status')
  setStatus(
    @CurrentUser() user: AuthUser,
    @Param('indentNo') indentNo: string,
    @Body() dto: UpdateIndentStatusDto,
  ) {
    return this.indents.setStatus(user, indentNo, dto.status);
  }
}
