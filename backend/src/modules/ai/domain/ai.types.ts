/** Contrat HTTP du service IA (SmartCampus-LLM, smartcampus/api/schemas.py) : mêmes champs, en snake_case. */

export interface AiHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiKnownProfile {
  first_name?: string | null;
  bac_section?: string | null;
  interests?: string[];
  school?: 'IIT' | 'ISB' | null;
  average?: number | null;
  status?: 'national' | 'international' | null;
}

export interface AiChatRequest {
  message: string;
  session_id?: string;
  history: AiHistoryMessage[];
  profile?: AiKnownProfile;
}

export interface AiSource {
  url: string;
  title: string;
  score: number | null; // cosinus du passage avec la question ; null pour une fiche de formation
}

export interface AiVerification {
  checked: number;
  unverified: string[];
  regenerated: boolean;
  fallback: boolean;
}

export interface AiChatResponse {
  answer: string;
  language: string;          // fr, en, ar-latn (arabizi), ar-arab
  model: string;
  sources: AiSource[];
  latency_ms: number;
  session_id: string | null;
  history_used: number;
  school_filter: string | null;
  tools: string[];
  verification: AiVerification;
  intent: string;
  stage: string;
  handoff: boolean;
  opt_out: boolean;
  attachments: { url: string; title: string }[];
  profile: Record<string, unknown>; // prenom, bac, interet, ecole, moyenne, statut…
  abstained: boolean;
  cached: boolean;
  agent: string;
  route: string;
  understood: string | null;
}

export type AiStreamEvent =
  | { type: 'meta'; data: { sources: AiSource[]; intent: string; stage: string } }
  | { type: 'token'; data: { text: string } }
  | { type: 'done'; data: AiChatResponse }
  | { type: 'error'; data: { status: number; detail: string } };

export type RelanceChannel = 'sms' | 'email' | 'whatsapp' | 'messenger' | 'instagram' | 'web';
export type RelanceLang = 'fr' | 'en' | 'arabizi' | 'ar';
export type RelancePhase = 'preinscription' | 'inscription';

export interface AiRelanceRequest {
  first_name?: string | null;
  bac_section?: string | null;
  interests?: string | null;
  school?: 'IIT' | 'ISB' | null;
  lang: RelanceLang;
  channel: RelanceChannel;
  phase: RelancePhase;
}

export interface AiRelanceResponse {
  message: string;
  sources: AiSource[];
  verification: AiVerification;
}

export interface AiHealth {
  status: string;
  llm_reachable: boolean;
  model: string;
  retriever: string;
  passages: number | null;
  stt: boolean;
  queue: { waiting?: number; max_waiting?: number };
  formations: string;
}

export interface AiTranscription {
  text: string;
  language: string;
}

export interface AiFaqEntry {
  id: string;
  question: string;
  answer: string;
  school: 'IIT' | 'ISB' | null;
  published: boolean;
}

export interface AiDocumentUpload {
  content: Buffer;
  filename: string;
  mimeType: string;
  school: 'IIT' | 'ISB';
  title?: string;
  agent?: string;
}
