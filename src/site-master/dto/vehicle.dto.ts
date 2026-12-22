import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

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
