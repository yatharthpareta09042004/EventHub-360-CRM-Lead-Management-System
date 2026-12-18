import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsString()
  @IsNotEmpty()
  roleName: string;
}

export class UpdateUserRoleDto {
  @IsString()
  @IsNotEmpty()
  roleName: string;
}

export class UpdateUserStatusDto {
  @IsBoolean()
  isActive: boolean;
}
