import { IsOptional, IsString } from 'class-validator';
import { GetReceiptDto } from '../../receipt/dto/get-receipt.dto';

export class GetRentalDto extends GetReceiptDto {
  @IsOptional() @IsString() vendor?: string;
}
