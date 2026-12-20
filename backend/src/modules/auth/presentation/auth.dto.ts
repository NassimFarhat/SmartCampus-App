import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const trimLower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class LoginDto {
  @ApiProperty({ example: 'admin@smartcampus.tn' })
  @Transform(trimLower) @IsEmail({}, { message: 'E-mail invalide.' }) @MaxLength(200)
  email: string;

  @ApiProperty({ example: 'Admin123!' })
  @IsString() @MinLength(1) @MaxLength(100)
  password: string;
}

export class RegisterDto extends LoginDto {
  @ApiProperty({ example: 'Amine Ben Salah' })
  @IsString() @MinLength(2) @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: 'Bac2026!', description: '8 caractères au moins, dont une lettre et un chiffre' })
  @IsString() @MinLength(8, { message: 'Le mot de passe doit faire au moins 8 caractères.' }) @MaxLength(100)
  @Matches(/(?=.*[A-Za-z])(?=.*\d)/, { message: 'Le mot de passe doit contenir une lettre et un chiffre.' })
  declare password: string;
}
