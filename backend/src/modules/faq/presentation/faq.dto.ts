import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { School } from '../../formations/domain/formation';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) => (value === '' ? null : value);

/** Mêmes bornes que le service IA (FaqBody). */
export class FaqDto {
  @ApiProperty({ example: 'Est-ce que l’IIT propose un foyer ?' }) @Transform(trim) @IsString() @MinLength(5) @MaxLength(500) question: string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(5) @MaxLength(3000) answer: string;
  @ApiPropertyOptional({ enum: School, nullable: true }) @IsOptional() @Transform(emptyToNull) @IsEnum(School) school: School | null = null;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() published = true;
}

export class UpdateFaqDto extends PartialType(FaqDto) {}

export class FaqQueryDto {
  @ApiPropertyOptional({ enum: School }) @IsOptional() @IsEnum(School) school?: School;
}
