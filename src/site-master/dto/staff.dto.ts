import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class StaffDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() designation?: string;
  @IsOptional() @IsString() scopeOfWork?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
