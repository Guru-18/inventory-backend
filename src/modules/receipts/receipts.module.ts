import { Body, Controller, Delete, Get, Module, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { Role } from '../users/user.entity';
import { CreateReceiptDto, ReceiptListQuery } from './receipts.dto';
import { ReceiptsService } from './receipts.service';

/** Receipt (MRN): New / Edit / View. Scoped to the user's working site. */
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Roles(...REPORTS) @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: ReceiptListQuery) {
    return this.receipts.list(u.siteId, q);
  }

  @Roles(...REPORTS) @Get(':rvNo')
  get(@CurrentUser() u: AuthUser, @Param('rvNo', ParseIntPipe) rvNo: number) {
    return this.receipts.get(u.siteId, rvNo);
  }

  @Roles(...DATA_ENTRY) @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateReceiptDto) {
    return this.receipts.create(u, dto);
  }

  @Roles(...DATA_ENTRY) @Put(':rvNo')
  update(@CurrentUser() u: AuthUser, @Param('rvNo', ParseIntPipe) rvNo: number, @Body() dto: CreateReceiptDto) {
    return this.receipts.update(u, rvNo, dto);
  }

  @Roles(Role.ADMIN) @Delete(':rvNo')
  remove(@CurrentUser() u: AuthUser, @Param('rvNo', ParseIntPipe) rvNo: number) {
    return this.receipts.remove(u, rvNo);
  }
}

@Module({ controllers: [ReceiptsController], providers: [ReceiptsService] })
export class ReceiptsModule {}
