import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class IssueReturnLineDto {
  /** Edit only: id of the existing line. Lines sent without an id are treated as new lines. */
  @IsOptional() @IsInt() id?: number;
  @IsString() itemCode: string;
  @IsOptional() @IsString() make?: string;
  @IsNumber() @Min(0) qtyReturned: number;
  /** Goes back into stock. */
  @IsNumber() @Min(0) qtyAccepted: number;
  @IsOptional() @IsString() usedFor?: string;
  /** Chargeable returns only */
  @IsOptional() @IsNumber() @Min(0) rate?: number;
  @IsOptional() @IsNumber() @Min(0) gstPct?: number;
}
