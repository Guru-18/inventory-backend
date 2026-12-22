import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class IssueLineDto {
  /** Edit only: id of the existing line. Lines sent without an id are treated as new lines. */
  @IsOptional() @IsInt() id?: number;
  @IsString() itemCode: string;
  @IsOptional() @IsString() make?: string;
  @IsOptional() @IsNumber() @Min(0) qtyRequested?: number;
  /** Must be more than 0; the service allows 0 only for an untouched imported line. */
  @IsNumber() @Min(0) qtyIssued: number;
  @IsOptional() @IsString() usedFor?: string;
  /** Chargeable issues only */
  @IsOptional() @IsNumber() @Min(0) rate?: number;
  @IsOptional() @IsNumber() @Min(0) gstPct?: number;
  @IsOptional() @IsNumber() @Min(0) handlingCharge?: number;
}
