import { Injectable, Logger } from '@nestjs/common';
import { ServiceUnavailableError } from '../../../common/domain/domain-error';
import { AppConfig } from '../../../config/app-config';

/**
 * Client HTTP du service IA : adresse, clé partagée (X-API-Key), délai maximal, et traduction des erreurs en
 * erreurs du domaine (le reste du backend ne voit jamais un code HTTP du service IA).
 */
@Injectable()
export class AiHttpClient {
  private readonly logger = new Logger(AiHttpClient.name);

  constructor(private readonly config: AppConfig) {}

  async json<T>(method: string, path: string, body?: unknown, timeoutMs?: number): Promise<T> {
    const response = await this.send(method, path, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    }, timeoutMs);
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  async form<T>(path: string, form: FormData): Promise<T> {
    const response = await this.send('POST', path, { body: form });
    return (await response.json()) as T;
  }

  /** Réponse binaire (audio WAV de /v1/speak). */
  async binary(path: string, body: unknown, timeoutMs?: number): Promise<Buffer> {
    const response = await this.send('POST', path, {
      body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
    }, timeoutMs);
    return Buffer.from(await response.arrayBuffer());
  }

  /** Requête dont on lit soi-même le corps (flux SSE) ; signal : arrêt si le candidat ferme la page. */
  async stream(path: string, body: unknown, signal?: AbortSignal): Promise<ReadableStream<Uint8Array>> {
    const response = await this.send('POST', path, {
      body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    }, undefined, signal);
    if (!response.body) throw new ServiceUnavailableError('Le service IA n’a renvoyé aucun flux.');
    return response.body;
  }

  private async send(method: string, path: string, init: { body?: string | FormData; headers?: Record<string, string> },
    timeoutMs = this.config.aiTimeoutMs, signal?: AbortSignal): Promise<Response> {
    const headers: Record<string, string> = { ...init.headers };
    if (this.config.aiServiceApiKey) headers['X-API-Key'] = this.config.aiServiceApiKey;
    const signals = [AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])];
    let response: Response;
    try {
      response = await fetch(`${this.config.aiServiceUrl}${path}`, {
        method, headers, body: init.body, signal: AbortSignal.any(signals),
      });
    } catch (error) {
      const reason = error instanceof Error && error.name === 'TimeoutError' ? 'met trop de temps à répondre' : 'ne répond pas';
      this.logger.warn(`${method} ${path} : ${error instanceof Error ? error.message : String(error)}`);
      throw new ServiceUnavailableError(`Le service IA ${reason} (${this.config.aiServiceUrl}).`, reason.startsWith('met') ? 504 : 503);
    }
    if (!response.ok) {
      const detail = await response.json().then((b) => (b as { detail?: unknown }).detail, () => undefined);
      const message = typeof detail === 'string' ? detail : `Le service IA a répondu ${response.status}.`;
      throw new ServiceUnavailableError(message, response.status === 401 || response.status === 403 ? 502 : response.status);
    }
    return response;
  }
}
