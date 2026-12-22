import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { CreateMaterialOutDto } from './material-out.dto';
import { MaterialOutService } from './material-out.service';

/** MON > New / Edit / View: material leaving the site. Scoped to the user's working site. */
@Controller('material-out')
export class MaterialOutController {
  constructor(private readonly mon: MaterialOutService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ReceiptListQuery) {
    return this.mon.list(user.siteId, query);
  }

  @Roles(...REPORTS)
  @Get(':monNo')
  get(@CurrentUser() user: AuthUser, @Param('monNo', ParseIntPipe) monNo: number) {
    return this.mon.get(user.siteId, monNo);
  }

  @Roles(...DATA_ENTRY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateMaterialOutDto) {
    return this.mon.create(user, dto);
  }

  @Roles(...DATA_ENTRY)
  @Put(':monNo')
  update(
    @CurrentUser() user: AuthUser,
    @Param('monNo', ParseIntPipe) monNo: number,
    @Body() dto: CreateMaterialOutDto,
  ) {
    return this.mon.update(user, monNo, dto);
  }
}
