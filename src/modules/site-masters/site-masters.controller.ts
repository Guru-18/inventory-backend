import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { DATA_ENTRY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { cleanVehicleNo } from '../../common/calc/receipt-calc';
import { norm, normOrNull } from '../../common/text';
import { ContractorDto, StaffDto, VehicleDto } from './site-masters.dto';
import { Contractor, Staff, Vehicle } from './site-masters.entities';
import { SiteMastersService } from './site-masters.service';

/** Free-text fields: trimmed and upper-cased like the imported data; empty becomes null. */
const texts = (dto: object, keys: string[]) =>
  Object.fromEntries(keys.map((key) => [key, normOrNull((dto as Record<string, unknown>)[key])]));

const contractor = (dto: ContractorDto) => ({
  ...texts(dto, [
    'code',
    'address',
    'gstinOrPan',
    'ownerName',
    'ownerContactNo',
    'authorisedPerson',
    'authorisedPersonContactNo',
  ]),
  name: norm(dto.name),
  email: dto.email?.trim() || null,
  isActive: dto.isActive ?? true,
});

const staff = (dto: StaffDto) => ({
  ...texts(dto, ['designation', 'scopeOfWork']),
  name: norm(dto.name),
  isActive: dto.isActive ?? true,
});

const vehicle = (dto: VehicleDto) => ({
  ...texts(dto, ['machineType', 'owner', 'rentalOrOwn', 'remarks']),
  vehicleNo: cleanVehicleNo(dto.vehicleNo),
  dateIn: dto.dateIn ?? null,
  dateOut: dto.dateOut ?? null,
  isActive: dto.isActive ?? true,
});

@Controller()
export class SiteMastersController {
  constructor(private readonly masters: SiteMastersService) {}

  /** ?all=1 also returns inactive ones (master screens). */
  @Get('contractors')
  listContractors(@CurrentUser() user: AuthUser, @Query('all') all?: string) {
    return this.masters.list(Contractor, 'name', user, all);
  }

  @Roles(...DATA_ENTRY)
  @Post('contractors')
  addContractor(@CurrentUser() user: AuthUser, @Body() dto: ContractorDto) {
    return this.masters.save(Contractor, 'contractor', 'name', user, contractor(dto));
  }

  @Roles(...DATA_ENTRY)
  @Patch('contractors/:id')
  editContractor(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ContractorDto,
  ) {
    return this.masters.save(Contractor, 'contractor', 'name', user, contractor(dto), id);
  }

  @Get('staff')
  listStaff(@CurrentUser() user: AuthUser, @Query('all') all?: string) {
    return this.masters.list(Staff, 'name', user, all);
  }

  @Roles(...DATA_ENTRY)
  @Post('staff')
  addStaff(@CurrentUser() user: AuthUser, @Body() dto: StaffDto) {
    return this.masters.save(Staff, 'staff', 'name', user, staff(dto));
  }

  @Roles(...DATA_ENTRY)
  @Patch('staff/:id')
  editStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: StaffDto,
  ) {
    return this.masters.save(Staff, 'staff', 'name', user, staff(dto), id);
  }

  @Get('vehicles')
  listVehicles(@CurrentUser() user: AuthUser, @Query('all') all?: string) {
    return this.masters.list(Vehicle, 'vehicleNo', user, all);
  }

  @Roles(...DATA_ENTRY)
  @Post('vehicles')
  addVehicle(@CurrentUser() user: AuthUser, @Body() dto: VehicleDto) {
    return this.masters.save(Vehicle, 'vehicle', 'vehicleNo', user, vehicle(dto));
  }

  @Roles(...DATA_ENTRY)
  @Patch('vehicles/:id')
  editVehicle(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VehicleDto,
  ) {
    return this.masters.save(Vehicle, 'vehicle', 'vehicleNo', user, vehicle(dto), id);
  }
}
