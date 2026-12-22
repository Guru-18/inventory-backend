import { IsIn, IsOptional } from 'class-validator';
import { GetReceiptDto } from '../../receipt/dto/get-receipt.dto';

export class GetPurchaseOrderDto extends GetReceiptDto {
  /** 'all' = orders of every site; otherwise only the working site. */
  @IsOptional() @IsIn(['all']) scope?: string;
}
