import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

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
