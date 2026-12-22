import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { SupplierType } from '../../utils/common/enum/supplier-type.enum';

export class SupplierDto {
  @IsString() @MinLength(2) name: string;
  @IsEnum(SupplierType) type: SupplierType;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() contactNo?: string;
  @IsOptional() @IsString() mobileNo?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
