import { Injectable } from '@nestjs/common';
import { AiAdministration } from '../domain/ai.ports';
import { AiDocumentUpload, AiFaqEntry } from '../domain/ai.types';
import { AiHttpClient } from './ai-http.client';

type Json = Record<string, unknown>;

/** Adaptateur HTTP du port AiAdministration (routes /admin/* du service IA). */
@Injectable()
export class HttpAiAdministrationAdapter extends AiAdministration {
  constructor(private readonly http: AiHttpClient) { super(); }

  metrics(): Promise<Json> { return this.http.json('GET', '/admin/metrics', undefined, 10_000); }
  sources(): Promise<Json> { return this.http.json('GET', '/admin/sources', undefined, 20_000); }
  publishSource(url: string, published: boolean): Promise<Json> {
    return this.http.json('POST', '/admin/sources/publish', { url, published });
  }
  startIngest(crawl: boolean): Promise<Json> { return this.http.json('POST', `/admin/ingest?crawl=${crawl}`); }
  ingestStatus(): Promise<Json> { return this.http.json('GET', '/admin/ingest', undefined, 10_000); }
  getConfig(): Promise<Json> { return this.http.json('GET', '/admin/config', undefined, 10_000); }
  updateConfig(patch: Json): Promise<Json> { return this.http.json('PUT', '/admin/config', patch); }
  rollbackConfig(version: number): Promise<Json> { return this.http.json('POST', `/admin/config/rollback/${version}`); }
  gaps(questions: string[], k?: number): Promise<Json> { return this.http.json('POST', '/admin/gaps', { questions, k }); }
  async upsertFaq(entry: AiFaqEntry): Promise<void> { await this.http.json('POST', '/admin/faq', entry); }
  async deleteFaq(id: string): Promise<void> { await this.http.json('DELETE', `/admin/faq/${encodeURIComponent(id)}`); }
  clearCache(): Promise<Json> { return this.http.json('POST', '/admin/cache/clear'); }
  listDocuments(): Promise<unknown[]> { return this.http.json('GET', '/admin/documents', undefined, 10_000); }

  addDocument(upload: AiDocumentUpload): Promise<Json> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(upload.content)], { type: upload.mimeType }), upload.filename);
    form.append('school', upload.school);
    form.append('title', upload.title ?? '');
    form.append('agent', upload.agent ?? '');
    return this.http.form('/admin/documents', form);
  }

  async deleteDocument(id: string): Promise<void> {
    await this.http.json('DELETE', `/admin/documents/${encodeURIComponent(id)}`);
  }
}
