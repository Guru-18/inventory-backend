import { IsDateString, IsOptional } from 'class-validator';
import { PaginationDto } from '../../utils/common/dto/pagination.dto';

export class GetReceiptDto extends PaginationDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}
