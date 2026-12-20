import { authHeaders, buildUrl, request, toApiError } from './http';
import { postStream } from './stream';
import {
  AiConfig, AiDocument, AiMetrics, AiSourceRow, Campaign, CampaignChannel, CampaignLang, CampaignMessage, CampaignPhase,
  Candidate, CandidateInput, Conversation, ConversationStatus, ConversationSummary, Exchange, FaqEntry, Fee, Formation,
  GapCluster, Health, IngestState, Level, Message, Page, Role, School, Session, Stage, Stats, UnansweredQuestion, User,
  WhatsAppStatus,
} from './types';

/** Un objet par domaine : les pages appellent ces fonctions, jamais fetch directement. */

export const authApi = {
  login: (email: string, password: string) => request<Session>('/api/auth/login', { body: { email, password } }),
  register: (email: string, password: string, fullName: string) =>
    request<Session>('/api/auth/register', { body: { email, password, fullName } }),
  me: () => request<User>('/api/auth/me'),
};

export const healthApi = {
  get: () => request<Health>('/api/health'),
};

export interface ConversationQuery { page?: number; size?: number; status?: ConversationStatus; search?: string; userId?: string }

export const conversationsApi = {
  list: (q: ConversationQuery = {}) => request<Page<ConversationSummary>>('/api/conversations', { query: { ...q } }),
  start: (title?: string) => request<Conversation>('/api/conversations', { body: title ? { title } : {} }),
  get: (id: string) => request<{ conversation: Conversation; messages: Message[] }>(`/api/conversations/${id}`),
  rename: (id: string, title: string) => request<Conversation>(`/api/conversations/${id}`, { method: 'PATCH', body: { title } }),
  setStatus: (id: string, status: ConversationStatus) =>
    request<Conversation>(`/api/conversations/${id}/status`, { method: 'PATCH', body: { status } }),
  remove: (id: string) => request<void>(`/api/conversations/${id}`, { method: 'DELETE' }),
  ask: (id: string, message: string, voice = false) =>
    request<Exchange>(`/api/conversations/${id}/messages`, { body: { message, voice } }),
  askStream: (id: string, message: string, voice: boolean, signal?: AbortSignal) =>
    postStream(`/api/conversations/${id}/messages/stream`, { message, voice }, signal),
  transcribe: (audio: Blob, filename: string) => {
    const form = new FormData();
    form.append('audio', audio, filename);
    return request<{ text: string; language: string }>('/api/conversations/transcribe', { form });
  },
  /** La réponse lue à voix haute : un fichier WAV produit en local par le service IA. */
  speak: async (text: string, language?: string): Promise<Blob> => {
    const response = await fetch(buildUrl('/api/conversations/speak'), {
      method: 'POST', headers: authHeaders(true), body: JSON.stringify({ text, language }),
    });
    if (!response.ok) throw await toApiError(response);
    return response.blob();
  },
};

export interface CandidateQuery { page?: number; size?: number; search?: string; school?: School; stage?: Stage; optOut?: boolean; handoff?: boolean }

export const candidatesApi = {
  me: () => request<Candidate>('/api/candidates/me'),
  updateMe: (data: CandidateInput) => request<Candidate>('/api/candidates/me', { method: 'PATCH', body: data }),
  list: (q: CandidateQuery = {}) => request<Page<Candidate>>('/api/candidates', { query: { ...q } }),
  create: (data: CandidateInput) => request<Candidate>('/api/candidates', { body: data }),
  update: (id: string, data: CandidateInput) => request<Candidate>(`/api/candidates/${id}`, { method: 'PATCH', body: data }),
  remove: (id: string) => request<void>(`/api/candidates/${id}`, { method: 'DELETE' }),
  import: (candidates: CandidateInput[]) => request<{ created: number }>('/api/candidates/import', { body: { candidates } }),
};

export type FormationInput = Pick<Formation, 'school' | 'name' | 'level' | 'description' | 'admission' | 'url' | 'active'>;
export type FeeInput = Pick<Fee, 'label' | 'amount' | 'currency' | 'period' | 'academicYear' | 'sourceUrl'>;

export const formationsApi = {
  list: (q: { school?: School; level?: Level; active?: boolean; search?: string } = {}) =>
    request<Formation[]>('/api/formations', { query: { ...q } }),
  create: (data: FormationInput) => request<Formation>('/api/formations', { body: data }),
  update: (id: string, data: Partial<FormationInput>) => request<Formation>(`/api/formations/${id}`, { method: 'PATCH', body: data }),
  remove: (id: string) => request<void>(`/api/formations/${id}`, { method: 'DELETE' }),
  addFee: (id: string, fee: FeeInput) => request<Fee>(`/api/formations/${id}/fees`, { body: fee }),
  updateFee: (id: string, feeId: string, fee: Partial<FeeInput>) =>
    request<Fee>(`/api/formations/${id}/fees/${feeId}`, { method: 'PATCH', body: fee }),
  removeFee: (id: string, feeId: string) => request<void>(`/api/formations/${id}/fees/${feeId}`, { method: 'DELETE' }),
};

export type FaqInput = Pick<FaqEntry, 'question' | 'answer' | 'school' | 'published'>;

export const faqApi = {
  published: (school?: School) => request<FaqEntry[]>('/api/faq', { query: { school } }),
  all: () => request<FaqEntry[]>('/api/faq/all'),
  create: (data: FaqInput) => request<FaqEntry>('/api/faq', { body: data }),
  update: (id: string, data: Partial<FaqInput>) => request<FaqEntry>(`/api/faq/${id}`, { method: 'PATCH', body: data }),
  remove: (id: string) => request<void>(`/api/faq/${id}`, { method: 'DELETE' }),
  sync: () => request<{ synced: number; failed: number }>('/api/faq/sync', { method: 'POST' }),
};

export interface CampaignInput {
  name: string;
  channel: CampaignChannel;
  lang: CampaignLang;
  phase: CampaignPhase;
  candidateIds?: string[];
  school?: School;
  stage?: Stage;
  /** Liste collée ou importée par l'administrateur (remplace les filtres). */
  recipients?: { name: string; phone: string }[];
  /** Même message pour tous ({prenom} remplacé) ; absent : chaque message est rédigé par l'assistant. */
  message?: string;
}

export const campaignsApi = {
  list: (page = 1) => request<Page<Campaign>>('/api/campaigns', { query: { page } }),
  channels: () => request<{ channel: CampaignChannel; live: boolean }[]>('/api/campaigns/channels'),
  get: (id: string) => request<Campaign & { messages: CampaignMessage[] }>(`/api/campaigns/${id}`),
  create: (data: CampaignInput) => request<Campaign>('/api/campaigns', { body: data }),
  generate: (id: string) => request<{ queued: number }>(`/api/campaigns/${id}/generate`, { method: 'POST' }),
  editMessage: (id: string, messageId: string, content: string) =>
    request<CampaignMessage>(`/api/campaigns/${id}/messages/${messageId}`, { method: 'PATCH', body: { content } }),
  send: (id: string) => request<Campaign>(`/api/campaigns/${id}/send`, { method: 'POST' }),
  remove: (id: string) => request<void>(`/api/campaigns/${id}`, { method: 'DELETE' }),
};

export const aiAdminApi = {
  metrics: () => request<AiMetrics>('/api/admin/ai/metrics'),
  sources: () => request<{ sources: AiSourceRow[]; collected_at: string | null }>('/api/admin/ai/sources'),
  publish: (url: string, published: boolean) => request<unknown>('/api/admin/ai/sources/publish', { body: { url, published } }),
  ingest: (crawl: boolean) => request<{ status: string }>('/api/admin/ai/ingest', { body: { crawl } }),
  ingestStatus: () => request<IngestState>('/api/admin/ai/ingest'),
  config: () => request<AiConfig>('/api/admin/ai/config'),
  updateConfig: (patch: Partial<AiConfig['current']>) => request<unknown>('/api/admin/ai/config', { method: 'PUT', body: patch }),
  rollback: (version: number) => request<unknown>(`/api/admin/ai/config/rollback/${version}`, { method: 'POST' }),
  clearCache: () => request<{ cleared: number }>('/api/admin/ai/cache/clear', { method: 'POST' }),
  documents: () => request<AiDocument[]>('/api/admin/ai/documents'),
  addDocument: (file: File, school: School, title: string, agent: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('school', school);
    if (title) form.append('title', title);
    if (agent) form.append('agent', agent);
    return request<AiDocument>('/api/admin/ai/documents', { form });
  },
  removeDocument: (id: string) => request<void>(`/api/admin/ai/documents/${id}`, { method: 'DELETE' }),
};

export const insightsApi = {
  unanswered: (limit = 100) => request<UnansweredQuestion[]>('/api/admin/insights/unanswered', { query: { limit } }),
  gaps: (k?: number) => request<{ questions: number; clusters: GapCluster[] }>('/api/admin/insights/gaps', { body: k ? { k } : {} }),
};

export const statsApi = {
  overview: () => request<Stats>('/api/stats'),
};

export const usersApi = {
  list: (page = 1) => request<Page<User>>('/api/users', { query: { page } }),
  setRole: (id: string, role: Role) => request<User>(`/api/users/${id}/role`, { method: 'PATCH', body: { role } }),
};

export const whatsappApi = {
  status: () => request<WhatsAppStatus>('/api/admin/whatsapp/status'),
  test: (to: string) => request<{ id: string }>('/api/admin/whatsapp/test', { body: { to } }),
};
