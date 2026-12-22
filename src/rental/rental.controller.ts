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
import { ADMIN_ONLY, DATA_ENTRY, REPORTS } from '../utils/common/constants/role-groups';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Roles } from '../auth/decorator/roles.decorator';
import { RentalDto } from './dto/rental.dto';
import { GetRentalDto } from './dto/get-rental.dto';
import { RentalService } from './rental.service';

@Controller('rentals')
export class RentalController {
  constructor(private readonly rentals: RentalService) {}

  @Roles(...REPORTS)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: GetRentalDto) {
    return this.rentals.list(user.siteId, query);
  }

  @Roles(...REPORTS)
  @Get('options')
  options(@CurrentUser() user: AuthUser) {
    return this.rentals.options(user.siteId);
  }

  @Roles(...REPORTS)
  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.rentals.get(user.siteId, id);
  }

  @Roles(...DATA_ENTRY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: RentalDto) {
    return this.rentals.save(user, dto);
  }

  @Roles(...DATA_ENTRY)
  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RentalDto,
  ) {
    return this.rentals.save(user, dto, id);
  }

  @Roles(...ADMIN_ONLY)
  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.rentals.remove(user, id);
  }
}
