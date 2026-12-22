import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IssueLineDto } from './issue-line.dto';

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
