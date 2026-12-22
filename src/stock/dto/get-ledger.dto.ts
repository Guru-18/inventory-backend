import { IsDateString } from 'class-validator';

export class GetLedgerDto {
  @IsDateString() from: string;
  @IsDateString() to: string;
}
