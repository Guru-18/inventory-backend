import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MaterialOutLineDto } from './material-out-line.dto';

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
