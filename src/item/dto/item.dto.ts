import { IsBoolean, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class ItemDto {
  @IsString() @MinLength(2) code: string;
  @IsString() @MinLength(2) description: string;
  @IsString() @MinLength(1) unit: string;
  @IsOptional() @IsString() unit1?: string;
  @IsOptional() @IsNumber() @Min(0) conversion1?: number;
  @IsOptional() @IsNumber() @Min(0) conversion2?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) gstRate?: number;
  @IsOptional() @IsString() hsnCode?: string;
  @IsOptional() @IsString() materialHead?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
