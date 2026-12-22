import { IsString, MinLength } from 'class-validator';

export class CancelPurchaseOrderDto {
  @IsString() @MinLength(3) reason: string;
}
