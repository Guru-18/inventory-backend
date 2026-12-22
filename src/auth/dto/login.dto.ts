import { IsInt, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @IsString() @IsNotEmpty() username: string;
  @IsString() @IsNotEmpty() password: string;
  /** Working site chosen on the login screen (loginform CmbSiteName). */
  @IsInt() siteId: number;
}
