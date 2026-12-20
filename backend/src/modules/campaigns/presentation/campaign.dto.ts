import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateNested,
} from 'class-validator';
import { School } from '../../formations/domain/formation';
import { STAGES, Stage } from '../../candidates/domain/candidate';
import {
  CAMPAIGN_CHANNELS, CAMPAIGN_LANGS, CAMPAIGN_PHASES, CampaignChannel, CampaignLang, CampaignPhase,
} from '../domain/campaign';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Un destinataire collé ou importé par l'administrateur : nom et numéro (fiche créée s'il n'en a pas). */
export class RecipientDto {
  @ApiProperty({ example: 'Amira Ben Salah' }) @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) name: string;
  @ApiProperty({ example: '+216 23 599 244' }) @Transform(trim) @IsString() @MinLength(6) @MaxLength(30) phone: string;
}

export class CreateCampaignDto {
  @ApiProperty({ example: 'Relance bac 2027 — IIT' }) @Transform(trim) @IsString() @MinLength(3) @MaxLength(120) name: string;
  @ApiProperty({ enum: CAMPAIGN_CHANNELS }) @IsIn(CAMPAIGN_CHANNELS) channel: CampaignChannel;
  @ApiProperty({ enum: CAMPAIGN_LANGS }) @IsIn(CAMPAIGN_LANGS) lang: CampaignLang;
  @ApiProperty({ enum: CAMPAIGN_PHASES }) @IsIn(CAMPAIGN_PHASES) phase: CampaignPhase;
  @ApiPropertyOptional({ type: [String], description: 'Destinataires choisis un à un (sinon : le filtre ci-dessous)' })
  @IsOptional() @IsArray() @ArrayMaxSize(1000) @IsUUID('all', { each: true }) candidateIds?: string[];
  @ApiPropertyOptional({ enum: School }) @IsOptional() @IsEnum(School) school?: School;
  @ApiPropertyOptional({ enum: STAGES }) @IsOptional() @IsIn(STAGES) stage?: Stage;
  @ApiPropertyOptional({ type: [RecipientDto], description: 'Liste collée ou importée (nom, numéro) : remplace les filtres' })
  @IsOptional() @IsArray() @ArrayMaxSize(1000) @ValidateNested({ each: true }) @Type(() => RecipientDto) recipients?: RecipientDto[];
  @ApiPropertyOptional({ description: 'Même message pour tous ({prenom} remplacé) ; absent : rédigé par l’assistant' })
  @IsOptional() @Transform(trim) @IsString() @MinLength(5) @MaxLength(2000) message?: string;
}

export class EditCampaignMessageDto {
  @ApiProperty() @Transform(trim) @IsString() @MinLength(5) @MaxLength(2000) content: string;
}
