import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PageQueryDto } from '../../../common/presentation/page-query.dto';
import { MAX_MESSAGE_CHARS } from '../application/conversations.service';
import { CONVERSATION_STATUSES, ConversationStatus } from '../domain/conversation';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class StartConversationDto {
  @ApiPropertyOptional({ example: 'Frais du cycle ingénieur' }) @IsOptional() @Transform(trim) @IsString() @MaxLength(200)
  title?: string;
}

export class SendMessageDto {
  @ApiProperty({ example: 'Chhal el frais mta3 el cycle ingénieur fi IIT ?' })
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(MAX_MESSAGE_CHARS) message: string;
  @ApiPropertyOptional({ description: 'Message dicté (transcrit par /transcribe)' }) @IsOptional() @IsBoolean() voice?: boolean;
}

export class SpeakDto {
  @ApiProperty({ example: 'La Licence Big Data coûte 667 DT / 9 mois.' })
  @IsString() @MinLength(1) @MaxLength(2000) text: string;
  @ApiPropertyOptional({ enum: ['fr', 'en', 'ar-latn', 'ar-arab'] }) @IsOptional() @IsIn(['fr', 'en', 'ar-latn', 'ar-arab']) language?: string;
}

export class RenameConversationDto {
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) title: string;
}

export class ConversationStatusDto {
  @ApiProperty({ enum: CONVERSATION_STATUSES }) @IsIn(CONVERSATION_STATUSES) status: ConversationStatus;
}

export class ConversationFilterDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: CONVERSATION_STATUSES }) @IsOptional() @IsIn(CONVERSATION_STATUSES) status?: ConversationStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) search?: string;
  @ApiPropertyOptional({ description: 'Admin : conversations d’un utilisateur' }) @IsOptional() @IsString() userId?: string;
}
