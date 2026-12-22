import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { MasterQuery } from '../../common/pagination';
import { SupplierDto } from './suppliers.dto';
import { SuppliersService } from './suppliers.service';

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  list(@Query() query: MasterQuery) {
    return this.suppliers.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.suppliers.get(id);
  }

  /** Admin Utils > New Supplier */
  @Roles(...ADMIN_ONLY)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: SupplierDto) {
    return this.suppliers.create(user, dto);
  }

  @Roles(...ADMIN_ONLY)
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SupplierDto,
  ) {
    return this.suppliers.update(user, id, dto);
  }
}
