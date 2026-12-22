import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';
import { GetReceiptDto } from '../../receipt/dto/get-receipt.dto';

export class GetAuditDto extends GetReceiptDto {
  @IsOptional() @IsString() entity?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @Type(() => Number) @IsInt() siteId?: number;
}
