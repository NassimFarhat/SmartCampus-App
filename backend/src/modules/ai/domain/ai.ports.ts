import {
  AiChatRequest, AiChatResponse, AiDocumentUpload, AiFaqEntry, AiHealth, AiRelanceRequest, AiRelanceResponse,
  AiStreamEvent, AiTranscription,
} from './ai.types';

/**
 * Port « assistant » : ce dont les conversations et les campagnes ont besoin. Séparé du port d'administration
 * (principe de ségrégation des interfaces) : un cas d'usage du chat ne dépend pas des routes d'ingestion.
 */
export abstract class AiAssistant {
  abstract chat(request: AiChatRequest): Promise<AiChatResponse>;
  abstract chatStream(request: AiChatRequest, signal?: AbortSignal): AsyncIterable<AiStreamEvent>;
  abstract relance(request: AiRelanceRequest): Promise<AiRelanceResponse>;
  abstract transcribe(audio: Buffer, filename: string, mimeType: string): Promise<AiTranscription>;
  /** Réponse lue à voix haute par les voix locales du service IA : un fichier WAV. */
  abstract speak(text: string, language?: string): Promise<Buffer>;
  abstract health(): Promise<AiHealth>;
}

/** Port « administration du service IA » : sources, ingestion, réglages, FAQ, documents, lacunes, mesures. */
export abstract class AiAdministration {
  abstract metrics(): Promise<Record<string, unknown>>;
  abstract sources(): Promise<Record<string, unknown>>;
  abstract publishSource(url: string, published: boolean): Promise<Record<string, unknown>>;
  abstract startIngest(crawl: boolean): Promise<Record<string, unknown>>;
  abstract ingestStatus(): Promise<Record<string, unknown>>;
  abstract getConfig(): Promise<Record<string, unknown>>;
  abstract updateConfig(patch: Record<string, unknown>): Promise<Record<string, unknown>>;
  abstract rollbackConfig(version: number): Promise<Record<string, unknown>>;
  abstract gaps(questions: string[], k?: number): Promise<Record<string, unknown>>;
  abstract upsertFaq(entry: AiFaqEntry): Promise<void>;
  abstract deleteFaq(id: string): Promise<void>;
  abstract clearCache(): Promise<Record<string, unknown>>;
  abstract listDocuments(): Promise<unknown[]>;
  abstract addDocument(upload: AiDocumentUpload): Promise<Record<string, unknown>>;
  abstract deleteDocument(id: string): Promise<void>;
}
