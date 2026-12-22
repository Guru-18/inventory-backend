import { IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class MaterialOutLineDto {
  /** Edit only: id of the existing line. Lines sent without an id are treated as new lines. */
  @IsOptional() @IsInt() id?: number;
  @IsString() @MinLength(1) itemCode: string;
  @IsOptional() @IsString() make?: string;
  @IsOptional() @IsString() size?: string;
  @IsOptional() @IsString() hsnCode?: string;
  @IsNumber() @Min(0) qty: number;
  @IsNumber() @Min(0) rate: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) discountPct?: number;
  /** Defaults to the item master GST rate. */
  @IsOptional() @IsNumber() @Min(0) @Max(100) gstRatePct?: number;
}
