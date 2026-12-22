import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ReceiptLineDto {
  /** Edit only: id of the existing line. Lines sent without an id are treated as new lines. */
  @IsOptional() @IsInt() id?: number;
  @IsString() itemCode: string;
  @IsOptional() @IsString() make?: string;
  @IsOptional() @IsString() size?: string;
  @IsOptional() @IsString() hsnCode?: string;
  @IsNumber() @Min(0) invoiceQty: number;
  @IsNumber() @Min(0) acceptedQty: number;
  @IsOptional() @IsNumber() @Min(0) tolerancePct?: number;
  @IsNumber() @Min(0) rate: number;
  @IsOptional() @IsNumber() @Min(0) discountPct?: number;
  /** Defaults to the item master GST rate. */
  @IsOptional() @IsNumber() @Min(0) gstRatePct?: number;
}
