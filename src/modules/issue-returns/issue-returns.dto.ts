import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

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

/** Mandatory fields follow Returnform.frm save validation (lines 195-201). */
export class CreateIssueReturnDto {
  /** Paper return slip number. If omitted the next number is used. */
  @IsOptional() @IsInt() @Min(1) slipNo?: number;
  @IsDateString() date: string;
  @IsOptional() @IsString() location?: string;
  /**
   * Tower and area are mandatory; the service lets them stay blank on imported slips that never
   * had them.
   */
  @IsOptional() @IsString() towerName?: string;
  @IsOptional() @IsString() area?: string;
  @IsString() @MinLength(1) returnType: string;
  @IsString() @MinLength(1) requestedBy: string;
  /** Contractor (PC name) or department that returns the material */
  @IsString() @MinLength(1) contractorName: string;
  @IsOptional() @IsString() receiverName?: string;
  @IsOptional() @IsString() vehicleMachineNo?: string;
  @IsOptional() @IsString() remarks?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => IssueReturnLineDto)
  lines: IssueReturnLineDto[];
}
