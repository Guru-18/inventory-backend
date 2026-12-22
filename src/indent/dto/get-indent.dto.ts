import { IsIn, IsOptional } from 'class-validator';
import { GetReceiptDto } from '../../receipt/dto/get-receipt.dto';
import { INDENT_STATUSES } from '../../utils/common/constants/indent-statuses';

export class GetIndentDto extends GetReceiptDto {
  @IsOptional() @IsIn(INDENT_STATUSES) status?: string;
}
