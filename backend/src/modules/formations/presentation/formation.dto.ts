import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsNumber, IsOptional, IsString, IsUrl, MaxLength, Min, MinLength } from 'class-validator';
import { CURRENCIES, Currency, LEVELS, Level, School } from '../domain/formation';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) => (typeof value === 'string' && value.trim() === '' ? null : value);

export class CreateFormationDto {
  @ApiProperty({ enum: School }) @IsEnum(School) school: School;
  @ApiProperty({ example: 'Licence Génie Logiciel' }) @Transform(trim) @IsString() @MinLength(3) @MaxLength(200) name: string;
  @ApiProperty({ enum: LEVELS }) @IsIn(LEVELS) level: Level;
  @ApiPropertyOptional() @IsOptional() @Transform(emptyToNull) @IsString() @MaxLength(5000) description: string | null = null;
  @ApiPropertyOptional({ description: 'Conditions d’admission saisies par l’admin (elles l’emportent sur le site)' })
  @IsOptional() @Transform(emptyToNull) @IsString() @MaxLength(3000) admission: string | null = null;
  @ApiPropertyOptional({ example: 'https://iit.tn/genie-logiciel/' })
  @IsOptional() @Transform(emptyToNull) @IsUrl({ require_protocol: true }) @MaxLength(500) url: string | null = null;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() active = true;
}

export class UpdateFormationDto extends PartialType(CreateFormationDto) {}

export class FormationFilterDto {
  @ApiPropertyOptional({ enum: School }) @IsOptional() @IsEnum(School) school?: School;
  @ApiPropertyOptional({ enum: LEVELS }) @IsOptional() @IsIn(LEVELS) level?: Level;
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => (value === undefined ? undefined : value === 'true' || value === true))
  @IsBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) search?: string;
}

export class CreateFeeDto {
  @ApiProperty({ example: 'Frais national' }) @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) label: string;
  @ApiProperty({ example: 556 }) @Type(() => Number) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) amount: number;
  @ApiProperty({ enum: CURRENCIES, default: 'DT' }) @IsIn(CURRENCIES) currency: Currency = 'DT';
  @ApiPropertyOptional({ example: '9 mois' }) @IsOptional() @Transform(emptyToNull) @IsString() @MaxLength(40) period: string | null = null;
  @ApiPropertyOptional({ example: '2026-2027' }) @IsOptional() @Transform(emptyToNull) @IsString() @MaxLength(20) academicYear: string | null = null;
  @ApiPropertyOptional() @IsOptional() @Transform(emptyToNull) @IsUrl({ require_protocol: true }) @MaxLength(500) sourceUrl: string | null = null;
}

export class UpdateFeeDto extends PartialType(CreateFeeDto) {}
