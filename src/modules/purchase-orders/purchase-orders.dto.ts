import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ORDER_TYPES } from '../../common/calc/po-calc';
import { ReceiptListQuery } from '../receipts/receipts.dto';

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

export class PurchaseOrderDto {
  /** New PO only: running number to use instead of the next automatic one. */
  @IsOptional() @IsInt() @Min(1) number?: number;
  /** Edit only: revision the screen was opened with; refuses an edit from an outdated screen. */
  @IsOptional() @IsInt() @Min(0) revNo?: number;
  @IsIn(ORDER_TYPES) orderType: string;
  @IsOptional() @IsString() materialType?: string;
  @IsDateString() poDate: string;
  @IsDateString() deliveryDate: string;
  @IsInt() supplierId: number;
  @IsOptional() @IsString() supplierAddress?: string;
  @IsOptional() @IsString() supplierContactPerson?: string;
  @IsOptional() @IsString() supplierContactNo?: string;
  @IsOptional() @IsString() supplierEmail?: string;
  @IsString() @MinLength(2) siteContactPerson: string;
  @IsString() @MinLength(5) siteContactNo: string;
  @IsOptional() @IsString() billingAddress?: string;
  @IsOptional() @IsString() shippingAddress?: string;
  @IsString() @MinLength(1) indentNo: string;
  @IsOptional() @IsDateString() indentDate?: string;
  @IsString() @MinLength(2) indentApprovedBy: string;
  @IsOptional() @IsString() remarks?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  terms?: string[];

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items: PurchaseOrderItemDto[];
}

export class PurchaseOrderListQuery extends ReceiptListQuery {
  /** 'all' = orders of every site; otherwise only the working site. */
  @IsOptional() @IsIn(['all']) scope?: string;
}

export class CancelPurchaseOrderDto {
  @IsString() @MinLength(3) reason: string;
}
