import { IsInt, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsString() @IsNotEmpty() username: string;
  @IsString() @IsNotEmpty() password: string;
  /** Working site chosen on the login screen (loginform CmbSiteName). */
  @IsInt() siteId: number;
}

export class ChangePasswordDto {
  @IsString() @IsNotEmpty() currentPassword: string;
  @IsString() @MinLength(6) newPassword: string;
}
