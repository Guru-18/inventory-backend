import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsDateString, IsOptional, IsString, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { cleanVehicleNo } from '../../common/calc/receipt-calc';
import { DATA_ENTRY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { norm } from '../../common/text';
import { Contractor, Staff, Vehicle } from './site-masters.entities';

export class ContractorDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() gstinOrPan?: string;
  @IsOptional() @IsString() ownerName?: string;
  @IsOptional() @IsString() ownerContactNo?: string;
  @IsOptional() @IsString() authorisedPerson?: string;
  @IsOptional() @IsString() authorisedPersonContactNo?: string;
  @IsOptional() @IsString() email?: string;
}

export class StaffDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() designation?: string;
  @IsOptional() @IsString() scopeOfWork?: string;
}

export class VehicleDto {
  @IsString() @MinLength(2) vehicleNo: string;
  @IsOptional() @IsString() machineType?: string;
  @IsOptional() @IsString() owner?: string;
  @IsOptional() @IsString() rentalOrOwn?: string;
  @IsOptional() @IsDateString() dateIn?: string;
  @IsOptional() @IsDateString() dateOut?: string;
  @IsOptional() @IsString() remarks?: string;
}

/** Per-site masters: contractors (PC names), staff, vehicles/machines. Always scoped to the working site. */
@Controller()
export class SiteMastersController {
  constructor(
    @InjectRepository(Contractor) private readonly contractors: Repository<Contractor>,
    @InjectRepository(Staff) private readonly staff: Repository<Staff>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
  ) {}

  @Get('contractors') listContractors(@CurrentUser() u: AuthUser) {
    return this.contractors.find({ where: { siteId: u.siteId }, order: { name: 'ASC' } });
  }
  @Roles(...DATA_ENTRY) @Post('contractors') addContractor(@CurrentUser() u: AuthUser, @Body() dto: ContractorDto) {
    return this.contractors.save(this.contractors.create({ ...dto, name: norm(dto.name), siteId: u.siteId }));
  }

  @Get('staff') listStaff(@CurrentUser() u: AuthUser) {
    return this.staff.find({ where: { siteId: u.siteId }, order: { name: 'ASC' } });
  }
  @Roles(...DATA_ENTRY) @Post('staff') addStaff(@CurrentUser() u: AuthUser, @Body() dto: StaffDto) {
    return this.staff.save(this.staff.create({ ...dto, name: norm(dto.name), siteId: u.siteId }));
  }

  @Get('vehicles') listVehicles(@CurrentUser() u: AuthUser) {
    return this.vehicles.find({ where: { siteId: u.siteId }, order: { vehicleNo: 'ASC' } });
  }
  @Roles(...DATA_ENTRY) @Post('vehicles') addVehicle(@CurrentUser() u: AuthUser, @Body() dto: VehicleDto) {
    return this.vehicles.save(this.vehicles.create({ ...dto, vehicleNo: cleanVehicleNo(dto.vehicleNo), siteId: u.siteId }));
  }
}

@Module({ imports: [TypeOrmModule.forFeature([Contractor, Staff, Vehicle])], controllers: [SiteMastersController] })
export class SiteMastersModule {}
