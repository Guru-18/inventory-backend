import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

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
