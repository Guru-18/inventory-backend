import { IsDateString, IsEnum, IsInt, IsOptional, IsString, MinLength } from 'class-validator';
import { UserRole } from '../../utils/common/enum/user-role.enum';

export class CreateUserDto {
  @IsString() @MinLength(2) username: string;
  @IsString() @MinLength(6) password: string;
  @IsEnum(UserRole) role: UserRole;
  @IsOptional() @IsInt() siteId?: number;
  @IsOptional() @IsDateString() validUpto?: string;
}
