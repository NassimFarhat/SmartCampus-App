import { readFile } from 'node:fs/promises';
import { Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../../../config/app-config';
import { AiAssistant } from '../../ai/domain/ai.ports';
import { CandidateRepository } from '../../candidates/domain/candidate';
import { normalizePhone } from '../../candidates/domain/phone';
import { ConversationsService } from '../../conversations/application/conversations.service';
import { ConversationRepository, Message } from '../../conversations/domain/conversation';
import {
  parseWebhook, splitForWhatsApp, WhatsAppError, WhatsAppGateway, WhatsAppInbound, WhatsAppStatus,
} from '../domain/whatsapp';
import { WhatsAppConversations } from './whatsapp-conversations';

export interface WhatsAppEvent {
  at: Date;
  kind: 'reçu' | 'envoyé' | 'état' | 'erreur';
  detail: string;
}

const UNAVAILABLE = 'L’assistant est momentanément indisponible. Réessayez dans quelques minutes.';
const UNSUPPORTED = 'Je lis les messages écrits et les messages vocaux. Pouvez-vous écrire votre question ?';

/**
 * Conversation WhatsApp avec l'assistant : chaque message reçu suit le même chemin que le chat du site
 * (historique, profil, contrôle des faits, fiche complétée), puis la réponse repart sur WhatsApp.
 */
@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);
  private readonly events: WhatsAppEvent[] = [];
  private readonly queues = new Map<string, Promise<void>>();

  constructor(
    private readonly gateway: WhatsAppGateway,
    private readonly threads: WhatsAppConversations,
    private readonly conversations: ConversationRepository,
    private readonly chat: ConversationsService,
    private readonly assistant: AiAssistant,
    private readonly candidates: CandidateRepository,
    private readonly config: AppConfig,
  ) {}

  /** Charge d'un webhook : les messages d'un même numéro sont traités dans l'ordre, un à la fois. */
  receive(payload: unknown): Promise<void> {
    const { messages, statuses } = parseWebhook(payload);
    statuses.forEach((s) => this.onStatus(s));
    const jobs = messages.map((m) => {
      const previous = this.queues.get(m.from) ?? Promise.resolve();
      const job = previous.then(() => this.onMessage(m)).catch((e) => this.note('erreur', describe(e)));
      this.queues.set(m.from, job);
      void job.finally(() => { if (this.queues.get(m.from) === job) this.queues.delete(m.from); });
      return job;
    });
    return Promise.all(jobs).then(() => undefined);
  }

  async status() {
    const wa = this.config.whatsapp;
    return {
      configured: wa.configured,
      phoneNumberId: wa.phoneNumberId || null,
      signatureChecked: wa.appSecret !== '',
      verifyToken: wa.verifyToken || null,
      template: `${wa.template} (${wa.templateLang})`,
      webhookUrl: await this.publicUrl(),
      events: [...this.events].reverse(),
    };
  }

  /** Message d'essai : le modèle approuvé, le seul autorisé pour un premier contact. */
  async sendTest(to: string): Promise<{ id: string }> {
    const number = normalizePhone(to);
    if (!number) throw new WhatsAppError(null, 'Numéro invalide.');
    const id = await this.gateway.sendTemplate(number);
    this.note('envoyé', `modèle d’essai à +${number}`);
    return { id };
  }

  private async onMessage(m: WhatsAppInbound): Promise<void> {
    if (await this.conversations.hasWhatsAppMessage(m.id)) return; // webhook renvoyé par Meta
    this.note('reçu', `+${m.from} : ${m.type === 'audio' ? 'message vocal' : (m.text ?? m.type).slice(0, 80)}`);
    await this.gateway.markRead(m.id).catch(() => undefined);
    const candidate = await this.threads.candidateFor(m.from, m.name);
    const conversation = await this.threads.conversationFor(candidate);

    // une relance attendait que le candidat écrive (premier contact par modèle) : elle part maintenant
    const pending = await this.pendingRelance(conversation.id);
    if (pending) {
      await this.conversations.addMessage(conversation.id, 'user', m.text ?? `[${m.type}]`, { waMessageId: m.id });
      await this.deliver(m.from, pending.content, pending);
      await this.conversations.updateMessageMeta(pending.id, { ...pending.meta, waPending: false });
      return;
    }

    let text = m.text;
    let voice = false;
    if (!text && m.mediaId) {
      try {
        const audio = await this.gateway.downloadMedia(m.mediaId);
        text = (await this.assistant.transcribe(audio.content, 'whatsapp.ogg', audio.mimeType)).text.trim() || null;
        voice = true;
      } catch (e) {
        this.note('erreur', `message vocal illisible : ${describe(e)}`);
      }
    }
    if (!text) {
      await this.sendSafely(m.from, UNSUPPORTED);
      return;
    }
    try {
      const exchange = await this.chat.answerIncoming(conversation, text, { waMessageId: m.id, ...(voice ? { voice: true } : {}) });
      await this.deliver(m.from, withLinks(exchange.answer), exchange.answer);
    } catch (e) {
      this.note('erreur', `réponse impossible : ${describe(e)}`);
      await this.sendSafely(m.from, UNAVAILABLE);
    }
  }

  private async deliver(to: string, text: string, message: Message): Promise<void> {
    try {
      for (const part of splitForWhatsApp(text)) await this.gateway.sendText(to, part);
      this.note('envoyé', `réponse à +${to} (${text.length} caractères)`);
    } catch (e) {
      this.note('erreur', `réponse non remise à +${to} : ${describe(e)}`);
      await this.conversations.updateMessageMeta(message.id, { ...message.meta, waError: describe(e) });
    }
  }

  private async sendSafely(to: string, text: string): Promise<void> {
    await this.gateway.sendText(to, text).catch((e) => this.note('erreur', describe(e)));
  }

  private async pendingRelance(conversationId: string): Promise<Message | null> {
    const [last] = await this.conversations.lastMessages(conversationId, 1);
    return last && last.role === 'assistant' && last.meta.waPending ? last : null;
  }

  private onStatus(s: WhatsAppStatus): void {
    if (s.status === 'failed') this.note('erreur', `message vers +${s.recipient} non remis : ${s.error ?? 'raison inconnue'}`);
    else this.note('état', `+${s.recipient} : ${s.status}`);
  }

  private async publicUrl(): Promise<string | null> {
    const file = this.config.whatsapp.publicUrlFile;
    if (!file) return null;
    const base = (await readFile(file, 'utf8').catch(() => '')).trim();
    return base ? `${base.replace(/\/+$/, '')}/webhook` : null;
  }

  private note(kind: WhatsAppEvent['kind'], detail: string): void {
    this.events.push({ at: new Date(), kind, detail });
    if (this.events.length > 30) this.events.shift();
    (kind === 'erreur' ? this.logger.warn : this.logger.log).call(this.logger, `[${kind}] ${detail}`);
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Les documents joints (lien de préinscription, brochure) deviennent des liens dans le texte. */
function withLinks(answer: Message): string {
  const links = (answer.meta.attachments ?? []).map((a) => `${a.title} : ${a.url}`);
  return links.length ? `${answer.content}\n\n${links.join('\n')}` : answer.content;
}
