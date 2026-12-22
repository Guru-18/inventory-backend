import { IsDateString, IsIn, IsOptional, IsString, Matches } from 'class-validator';

export class GetReportDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsDateString() asOn?: string;
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Month must look like 2026-04' })
  month?: string;
  @IsOptional() @IsString() supplier?: string;
  @IsOptional() @IsString() contractor?: string;
  @IsOptional() @IsString() vendor?: string;
  @IsOptional() @IsString() item?: string;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsIn(['all']) scope?: string;
  @IsOptional() @IsIn(['json', 'xlsx']) format?: string;
}
