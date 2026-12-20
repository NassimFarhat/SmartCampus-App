import { Page, PageQuery } from '../../../common/domain/page';
import { AiSource, AiVerification } from '../../ai/domain/ai.types';

export const CONVERSATION_STATUSES = ['open', 'handoff', 'closed'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];
export type MessageRole = 'user' | 'assistant';

export interface Conversation {
  id: string;
  userId: string | null;          // vide : candidat joint seulement par WhatsApp, sans compte
  candidateId: string | null;
  title: string;
  channel: string;
  status: ConversationStatus; // handoff : le candidat a demandé une personne
  createdAt: Date;
  lastMessageAt: Date;
}

/** Ce que l'assistant a dit de sa réponse : gardé pour le suivi (sources, agent, latence, contrôle…). */
export interface MessageMeta {
  question?: string;          // la question à laquelle cette réponse répond (questions sans réponse)
  language?: string;
  model?: string;
  sources?: AiSource[];
  intent?: string;
  stage?: string;
  agent?: string;
  route?: string;
  understood?: string | null;
  latencyMs?: number;
  abstained?: boolean;
  handoff?: boolean;
  optOut?: boolean;
  cached?: boolean;
  attachments?: { url: string; title: string }[];
  verification?: AiVerification;
  voice?: boolean;            // message dicté puis transcrit
  campaignId?: string;        // premier message d'une campagne de relance
  waMessageId?: string;       // identifiant WhatsApp du message reçu (doublons ignorés)
  waPending?: boolean;        // relance pas encore remise : WhatsApp exige d'abord un modèle approuvé
  waError?: string;           // la réponse n'a pas pu être remise sur WhatsApp
}

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  meta: MessageMeta;
  createdAt: Date;
}

export interface ConversationSummary extends Conversation {
  messageCount: number;
  lastMessage: string | null;
  ownerEmail: string | null;
  candidateName: string | null;
  candidatePhone: string | null;
}

export interface ConversationFilter {
  userId?: string;
  status?: ConversationStatus;
  search?: string;
}

export interface UnansweredQuestion {
  question: string;
  conversationId: string;
  askedAt: Date;
}

export abstract class ConversationRepository {
  abstract create(data: Pick<Conversation, 'userId' | 'candidateId' | 'title' | 'channel'>): Promise<Conversation>;
  abstract findById(id: string): Promise<Conversation | null>;
  /** Dernière conversation non fermée d'un candidat sur un canal (WhatsApp : une seule conversation suivie). */
  abstract findOpenByCandidate(candidateId: string, channel: string): Promise<Conversation | null>;
  /** Un message WhatsApp déjà reçu (Meta renvoie un webhook tant qu'il n'a pas eu de réponse 200). */
  abstract hasWhatsAppMessage(waMessageId: string): Promise<boolean>;
  /** Date du dernier message reçu du candidat sur ce canal (fenêtre de 24 h de WhatsApp). */
  abstract lastInboundAt(candidateId: string, channel: string): Promise<Date | null>;
  abstract updateMessageMeta(messageId: string, meta: MessageMeta): Promise<void>;
  abstract list(filter: ConversationFilter, page: PageQuery): Promise<Page<ConversationSummary>>;
  abstract messages(conversationId: string): Promise<Message[]>;
  /** Les « limit » derniers messages, du plus ancien au plus récent. */
  abstract lastMessages(conversationId: string, limit: number): Promise<Message[]>;
  abstract addMessage(conversationId: string, role: MessageRole, content: string, meta?: MessageMeta): Promise<Message>;
  abstract update(id: string, data: Partial<Pick<Conversation, 'title' | 'status'>>): Promise<Conversation | null>;
  abstract delete(id: string): Promise<boolean>;
  abstract unanswered(limit: number): Promise<UnansweredQuestion[]>;
  abstract stats(): Promise<ConversationStats>;
}

export interface ConversationStats {
  conversations: number;
  messages: number;
  answers: number;
  handoffs: number;
  abstained: number;
  averageLatencyMs: number | null;
  byIntent: Record<string, number>;
  byAgent: Record<string, number>;
  byLanguage: Record<string, number>;
  perDay: { day: string; messages: number }[];
}
