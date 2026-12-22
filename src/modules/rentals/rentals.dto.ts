import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { ReceiptListQuery } from '../receipts/receipts.dto';

export class RentalDto {
  @IsIn(['RECEIVED', 'RETURNED']) transType: string;
  @IsString() @MinLength(2) vendorName: string;
  @IsString() @MinLength(1) invoiceNo: string;
  @IsDateString() invoiceDate: string;
  /** Actual date the material came or went; rent is counted from this date. */
  @IsDateString() receivedDate: string;
  @IsString() @MinLength(2) itemName: string;
  @IsString() @MinLength(1) uom: string;
  @IsNumber() @IsPositive() qty: number;
  /** Defaults to qty. Rent and qty on hire use the accepted qty. */
  @IsOptional() @IsNumber() @Min(0) qtyAccepted?: number;
  @IsOptional() @IsNumber() @Min(0) rentPerMonthPerPiece?: number;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() vehicleNo?: string;
  @IsOptional() @IsString() remarks?: string;
}

export class RentalListQuery extends ReceiptListQuery {
  @IsOptional() @IsString() vendor?: string;
}
