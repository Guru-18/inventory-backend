import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ReceiptListQuery } from '../receipts/receipts.dto';

export const INDENT_STATUSES = ['OPEN', 'ORDERED', 'CLOSED'];

export class IndentLineDto {
  @IsOptional() @IsInt() id?: number;
  @IsString() @MinLength(1) itemCode: string;
  @IsNumber() @IsPositive() qtyRequired: number;
  @IsOptional() @IsNumber() @Min(0) weight?: number;
  @IsOptional() @IsBoolean() consumable?: boolean;
  @IsOptional() @IsString() technicalSpecification?: string;
  @IsOptional() @IsString() approvedMake?: string;
  @IsOptional() @IsString() areaOfConsumption?: string;
  @IsOptional() @IsString() boqItemNo?: string;
  @IsOptional() @IsNumber() @Min(0) budgetRate?: number;
  @IsOptional() @IsString() remarks?: string;
}

export class CreateIndentDto {
  @IsDateString() date: string;
  @IsOptional() @IsString() approvedBy?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => IndentLineDto)
  lines: IndentLineDto[];
}

export class IndentStatusDto {
  @IsIn(INDENT_STATUSES) status: string;
}

export class IndentListQuery extends ReceiptListQuery {
  @IsOptional() @IsIn(INDENT_STATUSES) status?: string;
}
