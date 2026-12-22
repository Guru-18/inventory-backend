import { IsNumber, IsOptional, IsPositive, IsString, Max, Min, MinLength } from 'class-validator';

export class PurchaseOrderItemDto {
  @IsString() @MinLength(1) itemCode: string;
  @IsOptional() @IsString() hsnNo?: string;
  @IsOptional() @IsString() make?: string;
  @IsOptional() @IsString() size?: string;
  @IsNumber() @IsPositive() orderQty: number;
  @IsNumber() @IsPositive() rate: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) discountPct?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) gstPct?: number;
  @IsOptional() @IsString() remarks?: string;
}
