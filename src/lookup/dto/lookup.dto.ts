import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { LOOKUP_CATEGORIES } from '../../utils/common/constants/lookup-categories';

export class LookupDto {
  @IsIn(LOOKUP_CATEGORIES as unknown as string[]) category: string;
  @IsString() @MinLength(1) @MaxLength(1000) value: string;
}
