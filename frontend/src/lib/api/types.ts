/** Formes des réponses du backend (src/modules/* côté NestJS). */

export type Role = 'admin' | 'candidate';
export type School = 'IIT' | 'ISB';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  createdAt: string;
}

export interface Session {
  accessToken: string;
  user: User;
}

export const STAGES = ['decouverte', 'conseil', 'decision', 'refus'] as const;
export type Stage = (typeof STAGES)[number];

export interface Candidate {
  id: string;
  userId: string | null;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  bacSection: string | null;
  average: number | null;
  interests: string[];
  school: School | null;
  status: 'national' | 'international' | null;
  stage: Stage;
  optOut: boolean;
  handoff: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CandidateInput = Partial<Omit<Candidate, 'id' | 'userId' | 'createdAt' | 'updatedAt'>> & { firstName?: string };

export interface Source {
  url: string;
  title: string;
  score: number | null;
}

export interface Verification {
  checked: number;
  unverified: string[];
  regenerated: boolean;
  fallback: boolean;
}

export interface MessageMeta {
  question?: string;
  language?: string;
  model?: string;
  sources?: Source[];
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
  verification?: Verification;
  voice?: boolean;
  campaignId?: string;
  waMessageId?: string;
  waPending?: boolean;
  waError?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  meta: MessageMeta;
  createdAt: string;
}

export type ConversationStatus = 'open' | 'handoff' | 'closed';

export interface Conversation {
  id: string;
  userId: string | null;
  candidateId: string | null;
  title: string;
  channel: string;
  status: ConversationStatus;
  createdAt: string;
  lastMessageAt: string;
}

export interface ConversationSummary extends Conversation {
  messageCount: number;
  lastMessage: string | null;
  ownerEmail: string | null;
  candidateName: string | null;
  candidatePhone: string | null;
}

export interface Exchange {
  conversation: Conversation;
  question: Message;
  answer: Message;
}

export type StreamEvent =
  | { type: 'meta'; data: { sources: Source[]; intent: string; stage: string } }
  | { type: 'token'; data: { text: string } }
  | { type: 'done'; data: Exchange }
  | { type: 'error'; data: { status: number; detail: string } };

export const LEVELS = ['prepa', 'licence', 'ingenieur', 'mastere', 'architecture', 'autre'] as const;
export type Level = (typeof LEVELS)[number];

export interface Fee {
  id: string;
  label: string;
  amount: number;
  currency: 'DT' | 'EUR';
  period: string | null;
  academicYear: string | null;
  sourceUrl: string | null;
}

export interface Formation {
  id: string;
  school: School;
  name: string;
  level: Level;
  description: string | null;
  admission: string | null;
  url: string | null;
  active: boolean;
  fees: Fee[];
  updatedAt?: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  school: School | null;
  published: boolean;
  syncedAt: string | null;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export const CAMPAIGN_CHANNELS = ['web', 'email', 'sms', 'whatsapp'] as const;
export const CAMPAIGN_LANGS = ['fr', 'en', 'arabizi', 'ar'] as const;
export const CAMPAIGN_PHASES = ['preinscription', 'inscription'] as const;
export type CampaignChannel = (typeof CAMPAIGN_CHANNELS)[number];
export type CampaignLang = (typeof CAMPAIGN_LANGS)[number];
export type CampaignPhase = (typeof CAMPAIGN_PHASES)[number];
export type CampaignStatus = 'draft' | 'generating' | 'ready' | 'sent';
export type CampaignMessageStatus = 'pending' | 'generated' | 'failed' | 'skipped' | 'sent' | 'simulated';

export interface Campaign {
  id: string;
  name: string;
  channel: CampaignChannel;
  lang: CampaignLang;
  phase: CampaignPhase;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  counts: Partial<Record<CampaignMessageStatus, number>>;
  recipients: number;
}

export interface CampaignMessage {
  id: string;
  campaignId: string;
  candidateId: string;
  content: string | null;
  status: CampaignMessageStatus;
  error: string | null;
  sentAt: string | null;
  candidate?: Pick<Candidate, 'id' | 'userId' | 'firstName' | 'lastName' | 'email' | 'phone' | 'optOut'>;
}

export interface Stats {
  users: { admins: number; candidates: number };
  candidates: { total: number; optOut: number; handoff: number; byStage: Record<string, number> };
  conversations: {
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
  };
  formations: { total: number; active: number };
  faq: { total: number; published: number };
  campaigns: { total: number; sent: number };
}

export interface ComponentHealth {
  ok: boolean;
  detail?: string;
}

export interface Health {
  status: 'ok' | 'degraded';
  backend: ComponentHealth;
  database: ComponentHealth;
  ai: ComponentHealth & {
    status?: string;
    llm_reachable?: boolean;
    model?: string;
    retriever?: string;
    passages?: number | null;
    stt?: boolean;
    queue?: { waiting?: number; max_waiting?: number };
    formations?: string;
  };
  whatsapp?: { configured: boolean };
}

export interface WhatsAppStatus {
  configured: boolean;
  phoneNumberId: string | null;
  signatureChecked: boolean;
  verifyToken: string | null;
  template: string;
  webhookUrl: string | null;
  events: { at: string; kind: 'reçu' | 'envoyé' | 'état' | 'erreur'; detail: string }[];
}

export interface AiSourceRow {
  url: string;
  site: string | null;
  kind: string | null;
  status: number | string | null;
  title: string;
  fetched_at: string | null;
  chunks: number;
  indexed_at: string | null;
  published: boolean;
  problem: string | null;
}

export interface IngestState {
  running: boolean;
  started_at?: number;
  finished_at?: number;
  crawl?: boolean;
  log?: string[];
  warnings?: string[];
  result?: { steps: unknown; passages: number };
  error?: string;
}

export interface AiConfig {
  current: {
    version: number;
    preinscription_urls?: Record<string, string>;
    tone?: string;
    forbidden_phrases?: string[];
    contact?: string;
    [key: string]: unknown;
  };
  history: { version: number; at: string; by: string }[];
}

export interface AiDocument {
  id: string;
  filename: string;
  kind: string;
  school: School;
  title: string;
  agent: string | null;
  at: string;
  passages?: number;
}

export interface AiMetrics {
  latency_ms?: { p50: number | null; p95: number | null; window: number };
  counts?: Record<string, number>;
  cache_items?: number;
}

export interface UnansweredQuestion {
  question: string;
  conversationId: string;
  askedAt: string;
}

export interface GapCluster {
  label: string;
  size: number;
  examples: string[];
}
