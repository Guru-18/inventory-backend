import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../utils/common/enum/user-role.enum';

export class UpdateUserDto {
  @IsOptional() @IsString() @MinLength(6) password?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsInt() siteId?: number | null;
  @IsOptional() @IsDateString() validUpto?: string | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
