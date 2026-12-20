import { Injectable } from '@nestjs/common';
import { AiAssistant } from '../domain/ai.ports';
import {
  AiChatRequest, AiChatResponse, AiHealth, AiRelanceRequest, AiRelanceResponse, AiStreamEvent, AiTranscription,
} from '../domain/ai.types';
import { AiHttpClient } from './ai-http.client';
import { readSse } from './sse';

/** Adaptateur HTTP du port AiAssistant (routes /v1/* du service IA). */
@Injectable()
export class HttpAiAssistantAdapter extends AiAssistant {
  constructor(private readonly http: AiHttpClient) { super(); }

  chat(request: AiChatRequest): Promise<AiChatResponse> {
    return this.http.json('POST', '/v1/chat', request);
  }

  async *chatStream(request: AiChatRequest, signal?: AbortSignal): AsyncIterable<AiStreamEvent> {
    const body = await this.http.stream('/v1/chat/stream', request, signal);
    for await (const { event, data } of readSse(body)) {
      if (event === 'meta' || event === 'token' || event === 'done' || event === 'error') {
        yield { type: event, data: JSON.parse(data) } as AiStreamEvent;
      }
    }
  }

  relance(request: AiRelanceRequest): Promise<AiRelanceResponse> {
    return this.http.json('POST', '/v1/relance', request);
  }

  transcribe(audio: Buffer, filename: string, mimeType: string): Promise<AiTranscription> {
    const form = new FormData();
    form.append('audio', new Blob([new Uint8Array(audio)], { type: mimeType }), filename);
    return this.http.form('/v1/transcribe', form);
  }

  speak(text: string, language?: string): Promise<Buffer> {
    return this.http.binary('/v1/speak', { text, language });
  }

  health(): Promise<AiHealth> {
    return this.http.json('GET', '/health', undefined, 5000);
  }
}
