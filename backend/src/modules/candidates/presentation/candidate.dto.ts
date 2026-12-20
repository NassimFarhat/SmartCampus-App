import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsEnum, IsIn, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min,
  MinLength, ValidateNested,
} from 'class-validator';
import { PageQueryDto } from '../../../common/presentation/page-query.dto';
import { School } from '../../formations/domain/formation';
import { CandidateStatus, STAGES, Stage } from '../domain/candidate';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) => (typeof value === 'string' && value.trim() === '' ? null : value);
const toBool = ({ value }: { value: unknown }) => (value === undefined ? undefined : value === 'true' || value === true);

export class CandidateDto {
  @ApiProperty({ example: 'Amine' }) @Transform(trim) @IsString() @MinLength(1) @MaxLength(60) firstName: string;
  @ApiPropertyOptional() @IsOptional() @Transform(emptyToNull) @IsString() @MaxLength(60) lastName?: string | null;
  @ApiPropertyOptional() @IsOptional() @Transform(emptyToNull) @IsEmail() @MaxLength(200) email?: string | null;
  @ApiPropertyOptional({ example: '+216 20 000 000' }) @IsOptional() @Transform(emptyToNull)
  @Matches(/^[+\d][\d\s-]{5,28}$/, { message: 'Téléphone invalide.' }) phone?: string | null;
  @ApiPropertyOptional({ example: 'Sciences techniques' }) @IsOptional() @Transform(emptyToNull) @IsString() @MaxLength(60)
  bacSection?: string | null;
  @ApiPropertyOptional({ example: 13.5 }) @IsOptional() @Transform(emptyToNull) @Type(() => Number) @IsNumber() @Min(0) @Max(20)
  average?: number | null;
  @ApiPropertyOptional({ type: [String], example: ['informatique'] }) @IsOptional() @IsArray() @ArrayMaxSize(5)
  @IsString({ each: true }) @MaxLength(60, { each: true }) interests?: string[];
  @ApiPropertyOptional({ enum: School }) @IsOptional() @Transform(emptyToNull) @IsEnum(School) school?: School | null;
  @ApiPropertyOptional({ enum: ['national', 'international'] }) @IsOptional() @Transform(emptyToNull)
  @IsIn(['national', 'international']) status?: CandidateStatus | null;
}

/** Ce que l'admin peut changer en plus (étape, relais, STOP levé). */
export class AdminCandidateDto extends CandidateDto {
  @ApiPropertyOptional({ enum: STAGES }) @IsOptional() @IsIn(STAGES) stage?: Stage;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() optOut?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() handoff?: boolean;
}

export class UpdateCandidateDto extends PartialType(AdminCandidateDto) {}

/** Le candidat complète sa propre fiche (pas son étape ni ses drapeaux). */
export class UpdateMyProfileDto extends PartialType(CandidateDto) {}

export class ImportCandidatesDto {
  @ApiProperty({ type: [CandidateDto] }) @IsArray() @ArrayMaxSize(1000) @ValidateNested({ each: true }) @Type(() => CandidateDto)
  candidates: CandidateDto[];
}

export class CandidateFilterDto extends PageQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) search?: string;
  @ApiPropertyOptional({ enum: School }) @IsOptional() @IsEnum(School) school?: School;
  @ApiPropertyOptional({ enum: STAGES }) @IsOptional() @IsIn(STAGES) stage?: Stage;
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() optOut?: boolean;
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() handoff?: boolean;
}

export class CandidateFilterOnly extends OmitType(CandidateFilterDto, ['page', 'size'] as const) {}
