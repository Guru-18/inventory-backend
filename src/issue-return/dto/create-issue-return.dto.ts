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
import { IssueReturnLineDto } from './issue-return-line.dto';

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
