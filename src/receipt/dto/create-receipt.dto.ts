import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { ReceiptLineDto } from './receipt-line.dto';

export class CreateReceiptDto {
  @IsDateString() date: string;
  @IsOptional() @IsString() gateEntryNo?: string;
  /** Either supplierId or supplierName must be given. */
  @IsOptional() @IsNumber() supplierId?: number;
  @IsOptional() @IsString() supplierName?: string;
  @IsOptional() @IsString() supplierGstin?: string;
  @IsOptional() @IsString() challanNo?: string;
  @IsOptional() @IsDateString() challanDate?: string;
  @IsOptional() @IsString() invoiceNo?: string;
  @IsOptional() @IsDateString() invoiceDate?: string;
  @IsOptional() @IsString() poNo?: string;
  @IsOptional() @IsString() weighSlipNo?: string;
  @IsOptional() @IsString() transportationMode?: string;
  @IsOptional() @IsString() vehicleNo?: string;
  @IsOptional() @IsNumber() grossWeight?: number;
  @IsOptional() @IsDateString() vehicleInDate?: string;
  @IsOptional() @IsNumber() tareWeight?: number;
  @IsOptional() @IsDateString() tareWeightDate?: string;
  @IsOptional() @IsNumber() moistureDeduction?: number;
  @IsOptional() @IsString() vehicleTimeIn?: string;
  @IsOptional() @IsString() vehicleTimeOut?: string;
  @IsOptional() @IsString() ewayBillNo?: string;
  @IsOptional() @IsString() operatorName?: string;
  @IsOptional() @IsString() remarks?: string;
  @IsOptional() @IsNumber() @Min(0) tcsAmount?: number;
  /** Set true after the user confirms the "duplicate MRN" warning (frmDuplicateMRN). */
  @IsOptional() @IsBoolean() allowDuplicate?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReceiptLineDto)
  lines: ReceiptLineDto[];
}
