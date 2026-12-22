import {
  Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { DataSource, EntityTarget, Not } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { cleanVehicleNo } from '../../common/calc/receipt-calc';
import { DATA_ENTRY } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { norm, normOrNull } from '../../common/text';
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
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class StaffDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() designation?: string;
  @IsOptional() @IsString() scopeOfWork?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class VehicleDto {
  @IsString() @MinLength(2) vehicleNo: string;
  @IsOptional() @IsString() machineType?: string;
  @IsOptional() @IsString() owner?: string;
  @IsOptional() @IsIn(['RENTAL', 'OWN']) rentalOrOwn?: string;
  @IsOptional() @IsDateString() dateIn?: string;
  @IsOptional() @IsDateString() dateOut?: string;
  @IsOptional() @IsString() remarks?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

type SiteMaster = Contractor | Staff | Vehicle;

/** Contractors (PC names), staff, vehicles/machines of the working site. Inactive ones are kept for old documents. */
@Injectable()
export class SiteMastersService {
  constructor(private readonly ds: DataSource, private readonly audit: AuditService) {}

  list<T extends SiteMaster>(entity: EntityTarget<T>, key: string, u: AuthUser, all?: string) {
    return this.ds.getRepository(entity).find({ where: { siteId: u.siteId, ...(all ? {} : { isActive: true }) }, order: { [key]: 'ASC' } } as object);
  }

  async save<T extends SiteMaster>(entity: EntityTarget<T>, name: string, key: string, u: AuthUser, data: object, id?: number) {
    const repo = this.ds.getRepository(entity);
    const before = id ? await repo.findOneBy({ id, siteId: u.siteId } as object) : null;
    if (id && !before) throw new NotFoundException(`This ${name} was not found at this site`);
    const value = (data as Record<string, unknown>)[key];
    if (await repo.exist({ where: { siteId: u.siteId, [key]: value, id: Not(id ?? 0) } } as object)) throw new ConflictException(`${value} already exists at this site`);
    return this.ds.transaction(async (em) => {
      const saved = await em.getRepository(entity).save({ ...(before ?? {}), ...data, siteId: u.siteId } as never);
      await this.audit.log(em, u, name, (saved as unknown as SiteMaster).id, before ? 'UPDATE' : 'CREATE', before, data);
      return saved;
    });
  }
}

/** Free-text fields: trimmed and upper-cased like the imported data; empty becomes null. */
const texts = (dto: object, keys: string[]) => Object.fromEntries(keys.map((k) => [k, normOrNull((dto as Record<string, unknown>)[k])]));
const contractor = (d: ContractorDto) => ({
  ...texts(d, ['code', 'address', 'gstinOrPan', 'ownerName', 'ownerContactNo', 'authorisedPerson', 'authorisedPersonContactNo']),
  name: norm(d.name), email: d.email?.trim() || null, isActive: d.isActive ?? true,
});
const staff = (d: StaffDto) => ({ ...texts(d, ['designation', 'scopeOfWork']), name: norm(d.name), isActive: d.isActive ?? true });
const vehicle = (d: VehicleDto) => ({
  ...texts(d, ['machineType', 'owner', 'rentalOrOwn', 'remarks']), vehicleNo: cleanVehicleNo(d.vehicleNo),
  dateIn: d.dateIn ?? null, dateOut: d.dateOut ?? null, isActive: d.isActive ?? true,
});

@Controller()
export class SiteMastersController {
  constructor(private readonly m: SiteMastersService) {}

  /** ?all=1 also returns inactive ones (master screens). */
  @Get('contractors') listContractors(@CurrentUser() u: AuthUser, @Query('all') all?: string) {
    return this.m.list(Contractor, 'name', u, all);
  }
  @Roles(...DATA_ENTRY) @Post('contractors') addContractor(@CurrentUser() u: AuthUser, @Body() dto: ContractorDto) {
    return this.m.save(Contractor, 'contractor', 'name', u, contractor(dto));
  }
  @Roles(...DATA_ENTRY) @Patch('contractors/:id') editContractor(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ContractorDto) {
    return this.m.save(Contractor, 'contractor', 'name', u, contractor(dto), id);
  }

  @Get('staff') listStaff(@CurrentUser() u: AuthUser, @Query('all') all?: string) {
    return this.m.list(Staff, 'name', u, all);
  }
  @Roles(...DATA_ENTRY) @Post('staff') addStaff(@CurrentUser() u: AuthUser, @Body() dto: StaffDto) {
    return this.m.save(Staff, 'staff', 'name', u, staff(dto));
  }
  @Roles(...DATA_ENTRY) @Patch('staff/:id') editStaff(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: StaffDto) {
    return this.m.save(Staff, 'staff', 'name', u, staff(dto), id);
  }

  @Get('vehicles') listVehicles(@CurrentUser() u: AuthUser, @Query('all') all?: string) {
    return this.m.list(Vehicle, 'vehicleNo', u, all);
  }
  @Roles(...DATA_ENTRY) @Post('vehicles') addVehicle(@CurrentUser() u: AuthUser, @Body() dto: VehicleDto) {
    return this.m.save(Vehicle, 'vehicle', 'vehicleNo', u, vehicle(dto));
  }
  @Roles(...DATA_ENTRY) @Patch('vehicles/:id') editVehicle(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: VehicleDto) {
    return this.m.save(Vehicle, 'vehicle', 'vehicleNo', u, vehicle(dto), id);
  }
}

@Module({ controllers: [SiteMastersController], providers: [SiteMastersService] })
export class SiteMastersModule {}
