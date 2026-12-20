import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsIn, IsObject, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { School } from '../../formations/domain/formation';

/** Agents du service IA (smartcampus/agents/catalog.py). */
export const AGENTS = ['conseiller', 'frais', 'formations', 'plan_etudes', 'admission', 'vie_etudiante', 'general'] as const;

export class PublishSourceDto {
  @ApiProperty() @IsUrl({ require_protocol: true }) @MaxLength(500) url: string;
  @ApiProperty() @IsBoolean() published: boolean;
}

export class IngestDto {
  @ApiPropertyOptional({ default: false, description: 'true : recollecte aussi le site (pages changées seulement)' })
  @IsOptional() @IsBoolean() crawl = false;
}

export class AiConfigDto {
  @ApiPropertyOptional({ example: { IIT: 'https://iit.tn/test/inscription/' } })
  @IsOptional() @IsObject() preinscription_urls?: Record<string, string>;
  @ApiPropertyOptional({ example: 'chaleureux, tutoiement' }) @IsOptional() @IsString() @MaxLength(600) tone?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true })
  forbidden_phrases?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) contact?: string;
}

export class UploadDocumentDto {
  @ApiProperty({ enum: School }) @IsEnum(School) school: School;
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @MaxLength(200) title?: string;
  @ApiPropertyOptional({ enum: AGENTS, description: 'vide : lu par tous les agents' })
  @IsOptional() @Transform(({ value }) => (value === '' ? undefined : value)) @IsIn(AGENTS) agent?: string;
}
