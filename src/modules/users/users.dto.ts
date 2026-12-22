import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Role } from './user.entity';

export class CreateUserDto {
  @IsString() @MinLength(2) username: string;
  @IsString() @MinLength(6) password: string;
  @IsEnum(Role) role: Role;
  @IsOptional() @IsInt() siteId?: number;
  @IsOptional() @IsDateString() validUpto?: string;
}

export class UpdateUserDto {
  @IsOptional() @IsString() @MinLength(6) password?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsInt() siteId?: number | null;
  @IsOptional() @IsDateString() validUpto?: string | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
