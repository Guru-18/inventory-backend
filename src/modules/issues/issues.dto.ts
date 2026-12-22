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

/** Mandatory fields follow Issueform.frm save validation (lines 213-219). */
export class CreateIssueDto {
  /** Paper issue slip number. If omitted the next number is used. */
  @IsOptional() @IsInt() @Min(1) slipNo?: number;
  @IsDateString() date: string;
  @IsOptional() @IsString() location?: string;
  /**
   * Tower and area are mandatory; the service lets them stay blank on imported slips that never
   * had them.
   */
  @IsOptional() @IsString() towerName?: string;
  @IsOptional() @IsString() area?: string;
  @IsString() @MinLength(1) issueType: string;
  @IsString() @MinLength(1) requestedBy: string;
  /** "Issued to": contractor (PC name) or DEPARTMENTAL / NEW MACHINE / SAFETY */
  @IsString() @MinLength(1) contractorName: string;
  @IsOptional() @IsString() receiverName?: string;
  @IsOptional() @IsString() vehicleMachineNo?: string;
  @IsOptional() @IsString() remarks?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => IssueLineDto)
  lines: IssueLineDto[];
}
