import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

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

export class CreateMaterialOutDto {
  @IsDateString() date: string;
  @IsOptional() @IsString() gatePassNo?: string;
  @IsString() @MinLength(2) partyName: string;
  @IsOptional() @IsString() partyGstin?: string;
  @IsString() @MinLength(1) challanNo: string;
  @IsOptional() @IsDateString() challanDate?: string;
  @IsString() @MinLength(1) invoiceNo: string;
  @IsOptional() @IsDateString() invoiceDate?: string;
  @IsOptional() @IsString() weighSlipNo?: string;
  @IsOptional() @IsString() transportationMode?: string;
  @IsOptional() @IsString() transporterName?: string;
  @IsOptional() @IsString() transporterGstin?: string;
  @IsOptional() @IsString() lrGrNo?: string;
  @IsOptional() @IsDateString() lrGrDate?: string;
  @IsOptional() @IsString() vehicleNo?: string;
  @IsOptional() @IsNumber() @Min(0) grossWeight?: number;
  @IsOptional() @IsNumber() @Min(0) tareWeight?: number;
  @IsOptional() @IsString() ewayBillNo?: string;
  @IsOptional() @IsString() operatorName?: string;
  @IsOptional() @IsString() remarks?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MaterialOutLineDto)
  lines: MaterialOutLineDto[];
}
