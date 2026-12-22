import { IsBoolean, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class SiteDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() state?: string;
  /** Decides CGST/SGST vs IGST. */
  @IsOptional()
  @Matches(/^[0-3][0-9]$/, { message: 'State code must be the 2 digits of the GST state, e.g. 06' })
  stateCode?: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() contactNo?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() billingAddress?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
