import {
  Body, Controller, Delete, Get, HttpCode, MaxFileSizeValidator, Param, ParseFilePipe, ParseUUIDPipe, Patch, Post, Query, Res,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/auth/decorators';
import { DomainError, ServiceUnavailableError } from '../../../common/domain/domain-error';
import { AuthUser } from '../../../common/domain/role';
import { ChatStreamEvent, ConversationsService } from '../application/conversations.service';
import {
  ConversationFilterDto, ConversationStatusDto, RenameConversationDto, SendMessageDto, SpeakDto, StartConversationDto,
} from './conversation.dto';

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // même borne que le service IA (api.max_audio_mb)

@ApiTags('Conversations')
@ApiBearerAuth()
@Controller('api/conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Post()
  start(@CurrentUser() user: AuthUser, @Body() body: StartConversationDto) { return this.conversations.start(user, body.title); }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ConversationFilterDto) {
    const { page, size, ...filter } = query;
    return this.conversations.list(user, filter, { page, size });
  }

  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Message vocal → texte (le texte est ensuite envoyé comme un message, voice = true)' })
  @HttpCode(200) @Post('transcribe')
  @UseInterceptors(FileInterceptor('audio', { limits: { fileSize: MAX_AUDIO_BYTES } }))
  transcribe(@UploadedFile(new ParseFilePipe({ validators: [new MaxFileSizeValidator({ maxSize: MAX_AUDIO_BYTES })] }))
    audio: Express.Multer.File) {
    return this.conversations.transcribe(audio.buffer, audio.originalname || 'message.webm', audio.mimetype || 'audio/webm');
  }

  @ApiOperation({ summary: 'Réponse de l’assistant → voix (WAV, voix locales du service IA)' })
  @HttpCode(200) @Post('speak')
  async speak(@Body() body: SpeakDto, @Res() res: Response) {
    const audio = await this.conversations.speak(body.text, body.language);
    res.type('audio/wav').setHeader('Cache-Control', 'private, max-age=3600');
    res.send(audio);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.conversations.get(user, id); }

  @Patch(':id')
  rename(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: RenameConversationDto) {
    return this.conversations.rename(user, id, body.title);
  }

  @Patch(':id/status')
  status(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: ConversationStatusDto) {
    return this.conversations.setStatus(user, id, body.status);
  }

  @HttpCode(204) @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.conversations.remove(user, id); }

  @ApiOperation({ summary: 'Question → réponse complète' })
  @Post(':id/messages')
  ask(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: SendMessageDto) {
    return this.conversations.ask(user, id, body.message, body.voice ?? false);
  }

  /**
   * Question → flux SSE (meta, token…, done avec les messages enregistrés, ou error). Les erreurs connues avant le
   * premier événement (conversation introuvable, service IA arrêté) restent des réponses HTTP ordinaires.
   */
  @ApiOperation({ summary: 'Question → réponse au fil de l’eau (text/event-stream)' })
  @Post(':id/messages/stream')
  async askStream(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: SendMessageDto,
    @Res() res: Response): Promise<void> {
    const abort = new AbortController();
    res.on('close', () => { if (!res.writableFinished) abort.abort(); });
    const events = this.conversations.askStream(user, id, body.message, body.voice ?? false, abort.signal);
    const first = await events.next(); // une erreur ici passe par le filtre d'exceptions (réponse JSON)
    res.status(200).set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    const write = (event: ChatStreamEvent) => res.write(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
    try {
      if (!first.done) write(first.value);
      for await (const event of events) write(event);
    } catch (error) {
      if (!abort.signal.aborted) write({ type: 'error', data: streamError(error) });
    } finally {
      res.end();
    }
  }
}

function streamError(error: unknown): { status: number; detail: string } {
  if (error instanceof ServiceUnavailableError) return { status: error.status, detail: error.message };
  if (error instanceof DomainError) return { status: 400, detail: error.message };
  return { status: 502, detail: 'Le flux du service IA s’est interrompu.' };
}
