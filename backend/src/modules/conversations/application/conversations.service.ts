import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppConfig } from '../../../config/app-config';
import { ForbiddenError, InvalidInputError, NotFoundError } from '../../../common/domain/domain-error';
import { ConversationAnsweredEvent } from '../../../common/domain/events';
import { Page, PageQuery } from '../../../common/domain/page';
import { AuthUser, Role } from '../../../common/domain/role';
import { AiAssistant } from '../../ai/domain/ai.ports';
import { AiChatRequest, AiChatResponse, AiSource } from '../../ai/domain/ai.types';
import { CandidatesService } from '../../candidates/application/candidates.service';
import { knownProfile } from '../../candidates/domain/profile-merge';
import {
  Conversation, ConversationFilter, ConversationRepository, ConversationStatus, ConversationSummary, Message, MessageMeta,
} from '../domain/conversation';

export const MAX_MESSAGE_CHARS = 1000;      // même borne que le service IA (config.yaml : api.max_message_chars)
const MAX_HISTORY_CHARS = 4000;              // borne d'un message d'historique côté service IA
const DEFAULT_TITLE = 'Nouvelle conversation';

/** Ce que le flux renvoie au navigateur : les événements du service IA, puis les messages enregistrés. */
export type ChatStreamEvent =
  | { type: 'meta'; data: { sources: AiSource[]; intent: string; stage: string } }
  | { type: 'token'; data: { text: string } }
  | { type: 'done'; data: ExchangeResult }
  | { type: 'error'; data: { status: number; detail: string } };

export interface ExchangeResult {
  conversation: Conversation;
  question: Message;
  answer: Message;
}

/**
 * Cas d'usage des conversations. Le backend garde l'historique (le service IA ne garde rien) : à chaque question,
 * il envoie les derniers messages et le profil connu du candidat, puis enregistre la question et la réponse
 * ensemble, une fois la réponse contrôlée reçue (une panne ne laisse pas de question orpheline).
 */
@Injectable()
export class ConversationsService {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly candidates: CandidatesService,
    private readonly assistant: AiAssistant,
    private readonly events: EventEmitter2,
    private readonly config: AppConfig,
  ) {}

  async start(user: AuthUser, title?: string, channel = 'web'): Promise<Conversation> {
    const candidate = user.role === Role.Candidate ? await this.candidates.forUser(user.id, user.fullName, user.email) : null;
    return this.conversations.create({ userId: user.id, candidateId: candidate?.id ?? null, title: title?.trim() || DEFAULT_TITLE, channel });
  }

  list(user: AuthUser, filter: ConversationFilter, page: PageQuery): Promise<Page<ConversationSummary>> {
    // Un candidat ne voit que ses conversations, quel que soit le filtre demandé.
    return this.conversations.list(user.role === Role.Admin ? filter : { ...filter, userId: user.id }, page);
  }

  async get(user: AuthUser, id: string): Promise<{ conversation: Conversation; messages: Message[] }> {
    const conversation = await this.owned(user, id);
    return { conversation, messages: await this.conversations.messages(id) };
  }

  async rename(user: AuthUser, id: string, title: string): Promise<Conversation> {
    await this.owned(user, id);
    return (await this.conversations.update(id, { title: title.trim() || DEFAULT_TITLE }))!;
  }

  async setStatus(user: AuthUser, id: string, status: ConversationStatus): Promise<Conversation> {
    await this.owned(user, id);
    return (await this.conversations.update(id, { status }))!;
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    await this.owned(user, id);
    await this.conversations.delete(id);
  }

  /** Question → réponse complète (sans flux). */
  async ask(user: AuthUser, id: string, text: string, voice = false): Promise<ExchangeResult> {
    const { conversation, request } = await this.prepare(user, id, text);
    const response = await this.assistant.chat(request);
    return this.record(conversation, request.message, response, voice ? { voice: true } : {});
  }

  /**
   * Message reçu par un autre canal que le site (WhatsApp) : même chemin que le chat (historique, profil, contrôle,
   * enregistrement, profil complété), sans compte connecté. Le canal qui l'appelle remet lui-même la réponse.
   */
  async answerIncoming(conversation: Conversation, text: string, questionMeta: MessageMeta = {}): Promise<ExchangeResult> {
    const request = await this.buildRequest(conversation, text.slice(0, MAX_MESSAGE_CHARS));
    const response = await this.assistant.chat(request);
    return this.record(conversation, request.message, response, questionMeta);
  }

  /** Question → jetons au fil de l'eau, puis la version contrôlée (qui fait foi) enregistrée. */
  async *askStream(user: AuthUser, id: string, text: string, voice = false, signal?: AbortSignal): AsyncGenerator<ChatStreamEvent> {
    const { conversation, request } = await this.prepare(user, id, text);
    for await (const event of this.assistant.chatStream(request, signal)) {
      if (event.type === 'done') {
        yield { type: 'done', data: await this.record(conversation, request.message, event.data, voice ? { voice: true } : {}) };
        return;
      }
      yield event;
      if (event.type === 'error') return;
    }
    if (!signal?.aborted) yield { type: 'error', data: { status: 502, detail: 'Le flux du service IA s’est interrompu.' } };
  }

  transcribe(audio: Buffer, filename: string, mimeType: string) {
    return this.assistant.transcribe(audio, filename, mimeType);
  }

  /** Une réponse de l'assistant lue à voix haute (WAV), dans la langue de la réponse. */
  speak(text: string, language?: string) {
    return this.assistant.speak(text, language);
  }

  private async prepare(user: AuthUser, id: string, text: string): Promise<{ conversation: Conversation; request: AiChatRequest }> {
    const conversation = await this.owned(user, id);
    return { conversation, request: await this.buildRequest(conversation, text) };
  }

  /** Requête au service IA : la question, les derniers messages et ce que la plateforme sait déjà du candidat. */
  private async buildRequest(conversation: Conversation, text: string): Promise<AiChatRequest> {
    const message = text.trim();
    if (!message) throw new InvalidInputError('Le message est vide.');
    if (message.length > MAX_MESSAGE_CHARS) throw new InvalidInputError(`Message trop long (${MAX_MESSAGE_CHARS} caractères au plus).`);
    if (conversation.status === 'closed') throw new InvalidInputError('Cette conversation est fermée : ouvrez-en une nouvelle.');
    const history = await this.conversations.lastMessages(conversation.id, this.config.chatHistoryMessages);
    const candidate = conversation.candidateId ? await this.candidates.get(conversation.candidateId).catch(() => null) : null;
    return {
      message,
      session_id: conversation.id,
      history: history.map((m) => ({ role: m.role, content: m.content.slice(0, MAX_HISTORY_CHARS) })),
      profile: candidate ? knownProfile(candidate) : undefined,
    };
  }

  private async record(conversation: Conversation, question: string, response: AiChatResponse, questionMeta: MessageMeta): Promise<ExchangeResult> {
    const asked = await this.conversations.addMessage(conversation.id, 'user', question, questionMeta);
    const answered = await this.conversations.addMessage(conversation.id, 'assistant', response.answer, answerMeta(question, response));
    const changes: Partial<Pick<Conversation, 'title' | 'status'>> = {};
    if (conversation.title === DEFAULT_TITLE) changes.title = question.length > 60 ? `${question.slice(0, 57)}…` : question;
    if (response.handoff && conversation.status === 'open') changes.status = 'handoff';
    const updated = Object.keys(changes).length ? (await this.conversations.update(conversation.id, changes))! : conversation;
    if (conversation.candidateId) {
      this.events.emit(ConversationAnsweredEvent.NAME, new ConversationAnsweredEvent(
        conversation.candidateId, response.profile ?? {}, response.stage, response.handoff, response.opt_out));
    }
    return { conversation: updated, question: asked, answer: answered };
  }

  private async owned(user: AuthUser, id: string): Promise<Conversation> {
    const conversation = await this.conversations.findById(id);
    if (!conversation) throw new NotFoundError('Conversation');
    if (user.role !== Role.Admin && conversation.userId !== user.id) throw new ForbiddenError('Cette conversation ne vous appartient pas.');
    return conversation;
  }
}

function answerMeta(question: string, r: AiChatResponse): MessageMeta {
  return {
    question, language: r.language, model: r.model, sources: r.sources, intent: r.intent, stage: r.stage, agent: r.agent,
    route: r.route, understood: r.understood, latencyMs: r.latency_ms, abstained: r.abstained, handoff: r.handoff,
    optOut: r.opt_out, cached: r.cached, attachments: r.attachments, verification: r.verification,
  };
}
