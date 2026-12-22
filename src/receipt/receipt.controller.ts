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
import { DATA_ENTRY, REPORTS } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { CreateReceiptDto } from './dto/create-receipt.dto';
import { GetReceiptDto } from './dto/get-receipt.dto';
import { ReceiptService } from './receipt.service';

/** Receipt (MRN): New / Edit / View. Scoped to the user's working site. */
@Controller('receipts')
export class ReceiptController {
  constructor(private readonly receipts: ReceiptService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: GetReceiptDto) {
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

  @Roles(UserRole.ADMIN)
  @Delete(':rvNo')
  remove(@CurrentUser() user: AuthUser, @Param('rvNo', ParseIntPipe) rvNo: number) {
    return this.receipts.remove(user, rvNo);
  }
}
