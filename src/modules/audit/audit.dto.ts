import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';
import { ReceiptListQuery } from '../receipts/receipts.dto';

export class AuditQuery extends ReceiptListQuery {
  @IsOptional() @IsString() entity?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @Type(() => Number) @IsInt() siteId?: number;
}
