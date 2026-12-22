import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ORDER_TYPES } from '../../utils/calc/po-calc';
import { PurchaseOrderItemDto } from './purchase-order-item.dto';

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
