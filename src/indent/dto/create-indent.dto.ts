import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { IndentLineDto } from './indent-line.dto';

export class CreateIndentDto {
  @IsDateString() date: string;
  @IsOptional() @IsString() approvedBy?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => IndentLineDto)
  lines: IndentLineDto[];
}
