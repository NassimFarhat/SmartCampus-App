/** Doublures en mémoire pour les tests unitaires : les cas d'usage dépendent de ports, pas de la base. */
import { randomUUID } from 'node:crypto';
import { Page, PageQuery, pageOf } from '../common/domain/page';
import { AiAssistant } from '../modules/ai/domain/ai.ports';
import {
  AiChatRequest, AiChatResponse, AiHealth, AiRelanceRequest, AiRelanceResponse, AiStreamEvent, AiTranscription,
} from '../modules/ai/domain/ai.types';
import { Candidate, CandidateData, CandidateFilter, CandidateRepository } from '../modules/candidates/domain/candidate';
import { normalizePhone } from '../modules/candidates/domain/phone';
import {
  Conversation, ConversationFilter, ConversationRepository, ConversationStats, ConversationSummary, Message, MessageMeta,
  MessageRole, UnansweredQuestion,
} from '../modules/conversations/domain/conversation';

export class InMemoryCandidates extends CandidateRepository {
  readonly rows: Candidate[] = [];

  async list(filter: CandidateFilter, page: PageQuery): Promise<Page<Candidate>> {
    const all = await this.listAll(filter);
    return pageOf(all.slice((page.page - 1) * page.size, page.page * page.size), all.length, page);
  }
  async listAll(f: CandidateFilter): Promise<Candidate[]> {
    return this.rows.filter((c) => (!f.ids || f.ids.includes(c.id)) && (!f.school || c.school === f.school)
      && (!f.stage || c.stage === f.stage) && (f.optOut === undefined || c.optOut === f.optOut)
      && (f.handoff === undefined || c.handoff === f.handoff));
  }
  async findById(id: string) { return this.rows.find((c) => c.id === id) ?? null; }
  async findByUserId(userId: string) { return this.rows.find((c) => c.userId === userId) ?? null; }
  async findByPhone(phone: string) {
    const key = normalizePhone(phone);
    return (key && this.rows.find((c) => normalizePhone(c.phone) === key)) || null;
  }
  async create(data: Partial<CandidateData> & Pick<CandidateData, 'firstName'>): Promise<Candidate> {
    const now = new Date();
    const row: Candidate = {
      id: randomUUID(), userId: null, lastName: null, email: null, phone: null, bacSection: null, average: null, interests: [],
      school: null, status: null, stage: 'decouverte', optOut: false, handoff: false, ...data, createdAt: now, updatedAt: now,
    };
    this.rows.push(row);
    return row;
  }
  async update(id: string, data: Partial<CandidateData>) {
    const row = this.rows.find((c) => c.id === id);
    if (!row) return null;
    Object.assign(row, data, { updatedAt: new Date() });
    return row;
  }
  async delete(id: string) {
    const i = this.rows.findIndex((c) => c.id === id);
    if (i < 0) return false;
    this.rows.splice(i, 1);
    return true;
  }
  async stats() { return { total: this.rows.length, optOut: 0, handoff: 0, byStage: {} }; }
}

export class InMemoryConversations extends ConversationRepository {
  readonly conversations: Conversation[] = [];
  readonly messagesList: Message[] = [];

  async create(data: Pick<Conversation, 'userId' | 'candidateId' | 'title' | 'channel'>): Promise<Conversation> {
    const c: Conversation = { id: randomUUID(), status: 'open', createdAt: new Date(), lastMessageAt: new Date(), ...data };
    this.conversations.push(c);
    return c;
  }
  async findById(id: string) { return this.conversations.find((c) => c.id === id) ?? null; }
  async list(filter: ConversationFilter, page: PageQuery): Promise<Page<ConversationSummary>> {
    const rows = this.conversations.filter((c) => !filter.userId || c.userId === filter.userId)
      .map((c) => ({ ...c, messageCount: this.messagesList.filter((m) => m.conversationId === c.id).length, lastMessage: null,
        ownerEmail: null, candidateName: null, candidatePhone: null }));
    return pageOf(rows, rows.length, page);
  }
  async messages(id: string) { return this.messagesList.filter((m) => m.conversationId === id); }
  async lastMessages(id: string, limit: number) { return (await this.messages(id)).slice(-limit); }
  async addMessage(conversationId: string, role: MessageRole, content: string, meta: MessageMeta = {}) {
    const m: Message = { id: randomUUID(), conversationId, role, content, meta, createdAt: new Date() };
    this.messagesList.push(m);
    return m;
  }
  async update(id: string, data: Partial<Pick<Conversation, 'title' | 'status'>>) {
    const c = this.conversations.find((x) => x.id === id);
    if (!c) return null;
    Object.assign(c, data);
    return c;
  }
  async delete(id: string) {
    const i = this.conversations.findIndex((c) => c.id === id);
    if (i >= 0) this.conversations.splice(i, 1);
    return i >= 0;
  }
  async findOpenByCandidate(candidateId: string, channel: string) {
    return [...this.conversations].reverse().find((c) => c.candidateId === candidateId && c.channel === channel && c.status !== 'closed') ?? null;
  }
  async hasWhatsAppMessage(waMessageId: string) { return this.messagesList.some((m) => m.meta.waMessageId === waMessageId); }
  async lastInboundAt(candidateId: string, channel: string) {
    const ids = new Set(this.conversations.filter((c) => c.candidateId === candidateId && c.channel === channel).map((c) => c.id));
    const dates = this.messagesList.filter((m) => ids.has(m.conversationId) && m.role === 'user').map((m) => m.createdAt.getTime());
    return dates.length ? new Date(Math.max(...dates)) : null;
  }
  async updateMessageMeta(messageId: string, meta: MessageMeta) { this.messagesList.find((m) => m.id === messageId)!.meta = meta; }
  async unanswered(): Promise<UnansweredQuestion[]> { return []; }
  async stats(): Promise<ConversationStats> { throw new Error('non utilisé'); }
}

/** Réponse type du service IA ; chaque test change ce qui l'intéresse. */
export function aiAnswer(overrides: Partial<AiChatResponse> = {}): AiChatResponse {
  return {
    answer: 'Les frais du cycle ingénieur sont indiqués sur la fiche officielle.', language: 'fr', model: 'smartcampus-darja',
    sources: [{ url: 'https://iit.tn/frais', title: 'Frais', score: 0.82 }], latency_ms: 1700, session_id: null, history_used: 0,
    school_filter: null, tools: [], verification: { checked: 1, unverified: [], regenerated: false, fallback: false },
    intent: 'frais', stage: 'conseil', handoff: false, opt_out: false, attachments: [], profile: {}, abstained: false,
    cached: false, agent: 'frais', route: 'rag', understood: null, ...overrides,
  };
}

export class FakeAiAssistant extends AiAssistant {
  readonly requests: AiChatRequest[] = [];
  readonly relances: AiRelanceRequest[] = [];
  next: AiChatResponse | Error = aiAnswer();
  streamTokens = ['Les frais ', 'sont…'];
  relanceFailsFor = new Set<string>();

  async chat(request: AiChatRequest): Promise<AiChatResponse> {
    this.requests.push(request);
    if (this.next instanceof Error) throw this.next;
    return this.next;
  }
  async *chatStream(request: AiChatRequest): AsyncIterable<AiStreamEvent> {
    this.requests.push(request);
    if (this.next instanceof Error) throw this.next;
    yield { type: 'meta', data: { sources: this.next.sources, intent: this.next.intent, stage: this.next.stage } };
    for (const text of this.streamTokens) yield { type: 'token', data: { text } };
    yield { type: 'done', data: this.next };
  }
  async relance(request: AiRelanceRequest): Promise<AiRelanceResponse> {
    this.relances.push(request);
    if (request.first_name && this.relanceFailsFor.has(request.first_name)) throw new Error('Service IA arrêté');
    return { message: `Bonjour ${request.first_name} ! … Répondez STOP pour ne plus recevoir de messages.`, sources: [],
      verification: { checked: 0, unverified: [], regenerated: false, fallback: false } };
  }
  async transcribe(): Promise<AiTranscription> { return { text: 'chhal el frais', language: 'ar-latn' }; }
  readonly spoken: { text: string; language?: string }[] = [];
  async speak(text: string, language?: string): Promise<Buffer> { this.spoken.push({ text, language }); return Buffer.from('RIFF'); }
  async health(): Promise<AiHealth> {
    return { status: 'ok', llm_reachable: true, model: 'smartcampus-darja', retriever: 'hybride', passages: 929, stt: true, queue: {}, formations: 'backend' };
  }
}

/** Faux WhatsApp : garde ce qui aurait été envoyé à Meta. */
export class FakeWhatsAppGateway {
  configured = true;
  sent: { to: string; kind: 'text' | 'template'; body?: string }[] = [];
  read: string[] = [];
  failText: Error | null = null;

  async sendText(to: string, body: string) {
    if (this.failText) throw this.failText;
    this.sent.push({ to, kind: 'text', body });
    return `wamid.${this.sent.length}`;
  }
  async sendTemplate(to: string) {
    this.sent.push({ to, kind: 'template' });
    return `wamid.${this.sent.length}`;
  }
  async markRead(id: string) { this.read.push(id); }
  async downloadMedia() { return { content: Buffer.from('ogg'), mimeType: 'audio/ogg' }; }
}

/** Charge d'un webhook de Meta pour un message texte (ou vocal sans texte). */
export function whatsAppPayload(from: string, id: string, text: string | null, name = 'Amine Ben Ali') {
  return {
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ field: 'messages', value: {
      contacts: [{ wa_id: from, profile: { name } }],
      messages: [text === null
        ? { id, from, timestamp: '1765650000', type: 'audio', audio: { id: 'media-1' } }
        : { id, from, timestamp: '1765650000', type: 'text', text: { body: text } }],
    } }] }],
  };
}
