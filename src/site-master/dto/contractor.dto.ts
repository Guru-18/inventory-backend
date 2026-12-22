import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class ContractorDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() gstinOrPan?: string;
  @IsOptional() @IsString() ownerName?: string;
  @IsOptional() @IsString() ownerContactNo?: string;
  @IsOptional() @IsString() authorisedPerson?: string;
  @IsOptional() @IsString() authorisedPersonContactNo?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
