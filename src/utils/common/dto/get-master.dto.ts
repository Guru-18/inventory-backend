import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from './pagination.dto';

/** Masters: ?active=1 leaves out inactive records (used by the pick lists of the forms). */
export class GetMasterDto extends PaginationDto {
  @IsOptional() @IsString() active?: string;
}
