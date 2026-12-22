import { IsIn } from 'class-validator';
import { INDENT_STATUSES } from '../../utils/common/constants/indent-statuses';

export class UpdateIndentStatusDto {
  @IsIn(INDENT_STATUSES) status: string;
}
