import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { Role } from '../users/user.entity';
import { CreateReceiptDto, ReceiptListQuery } from './receipts.dto';
import { ReceiptsService } from './receipts.service';

/** Receipt (MRN): New / Edit / View. Scoped to the user's working site. */
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ReceiptListQuery) {
    return this.receipts.list(user.siteId, query);
  }

  @Roles(...REPORTS)
  @Get(':rvNo')
  get(@CurrentUser() user: AuthUser, @Param('rvNo', ParseIntPipe) rvNo: number) {
    return this.receipts.get(user.siteId, rvNo);
  }

  @Roles(...DATA_ENTRY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReceiptDto) {
    return this.receipts.create(user, dto);
  }

  @Roles(...DATA_ENTRY)
  @Put(':rvNo')
  update(
    @CurrentUser() user: AuthUser,
    @Param('rvNo', ParseIntPipe) rvNo: number,
    @Body() dto: CreateReceiptDto,
  ) {
    return this.receipts.update(user, rvNo, dto);
  }

  @Roles(Role.ADMIN)
  @Delete(':rvNo')
  remove(@CurrentUser() user: AuthUser, @Param('rvNo', ParseIntPipe) rvNo: number) {
    return this.receipts.remove(user, rvNo);
  }
}
