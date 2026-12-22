import { Body, Controller, Get, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { Role } from '../users/user.entity';
import { StockModule } from '../stock/stock.module';
import { CreateIndentDto, IndentListQuery, IndentStatusDto } from './indents.dto';
import { IndentsService } from './indents.service';

@Controller('indents')
export class IndentsController {
  constructor(private readonly indents: IndentsService) {}

  @Roles(...REPORTS) @Get() list(@CurrentUser() u: AuthUser, @Query() q: IndentListQuery) {
    return this.indents.list(u.siteId, q);
  }
  @Roles(...REPORTS) @Get(':indentNo') get(@CurrentUser() u: AuthUser, @Param('indentNo') no: string) {
    return this.indents.get(u.siteId, no);
  }
  @Roles(...DATA_ENTRY) @Post() create(@CurrentUser() u: AuthUser, @Body() dto: CreateIndentDto) {
    return this.indents.create(u, dto);
  }
  @Roles(...DATA_ENTRY) @Put(':indentNo') update(@CurrentUser() u: AuthUser, @Param('indentNo') no: string, @Body() dto: CreateIndentDto) {
    return this.indents.update(u, no, dto);
  }
  /** The purchaser marks an indent as ordered / closed too. */
  @Roles(...DATA_ENTRY, Role.PURCHASER) @Patch(':indentNo/status')
  setStatus(@CurrentUser() u: AuthUser, @Param('indentNo') no: string, @Body() dto: IndentStatusDto) {
    return this.indents.setStatus(u, no, dto.status);
  }
}

@Module({ imports: [StockModule], controllers: [IndentsController], providers: [IndentsService] })
export class IndentsModule {}
