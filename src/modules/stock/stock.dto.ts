import { IsDateString, IsOptional, IsString } from 'class-validator';

export class StockQuery {
  @IsOptional() @IsDateString() asOn?: string;
  @IsOptional() @IsString() q?: string;
  /** 'all' = every site (ADMIN / PURCHASER / VIEWER only) */
  @IsOptional() @IsString() scope?: string;
}

export class LedgerQuery {
  @IsDateString() from: string;
  @IsDateString() to: string;
}
