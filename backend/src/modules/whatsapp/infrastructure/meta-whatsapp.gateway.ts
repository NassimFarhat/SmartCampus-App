import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../config/app-config';
import { explainWhatsAppError, WhatsAppError, WhatsAppGateway } from '../domain/whatsapp';

const TIMEOUT_MS = 20_000;

/** Adaptateur HTTP vers l'API WhatsApp Cloud de Meta (graph.facebook.com). */
@Injectable()
export class MetaWhatsAppGateway extends WhatsAppGateway {
  constructor(private readonly config: AppConfig) { super(); }

  get configured(): boolean { return this.config.whatsapp.configured; }

  async sendText(to: string, body: string): Promise<string> {
    return this.send({ recipient_type: 'individual', to, type: 'text', text: { preview_url: true, body } });
  }

  async sendTemplate(to: string): Promise<string> {
    const { template, templateLang } = this.config.whatsapp;
    return this.send({ to, type: 'template', template: { name: template, language: { code: templateLang } } });
  }

  async markRead(messageId: string): Promise<void> {
    await this.call(`${this.config.whatsapp.phoneNumberId}/messages`, { method: 'POST', body: { status: 'read', message_id: messageId } });
  }

  async downloadMedia(mediaId: string): Promise<{ content: Buffer; mimeType: string }> {
    const info = (await this.call(mediaId, { method: 'GET' })) as { url?: string; mime_type?: string };
    if (!info.url) throw new WhatsAppError(null, 'Adresse du fichier vocal absente.');
    const response = await fetch(info.url, {
      headers: { Authorization: `Bearer ${this.config.whatsapp.token}` }, signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new WhatsAppError(null, `Téléchargement du message vocal refusé (${response.status}).`);
    return { content: Buffer.from(await response.arrayBuffer()), mimeType: info.mime_type ?? 'audio/ogg' };
  }

  private async send(message: Record<string, unknown>): Promise<string> {
    const out = (await this.call(`${this.config.whatsapp.phoneNumberId}/messages`, {
      method: 'POST', body: { messaging_product: 'whatsapp', ...message },
    })) as { messages?: { id: string }[] };
    return out.messages?.[0]?.id ?? '';
  }

  private async call(path: string, init: { method: 'GET' | 'POST'; body?: Record<string, unknown> }): Promise<unknown> {
    const { token, apiVersion, configured } = this.config.whatsapp;
    if (!configured) throw new WhatsAppError(null, 'WhatsApp n’est pas configuré (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID).');
    const body = init.body ? { ...init.body, ...(path.endsWith('/messages') ? { messaging_product: 'whatsapp' } : {}) } : undefined;
    let response: Response;
    try {
      response = await fetch(`https://graph.facebook.com/${apiVersion}/${path}`, {
        method: init.method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new WhatsAppError(null, 'Meta ne répond pas (connexion internet ?).');
    }
    const json = (await response.json().catch(() => ({}))) as { error?: { code?: number; message?: string } };
    if (!response.ok || json.error) {
      const code = json.error?.code ?? null;
      throw new WhatsAppError(code, explainWhatsAppError(code, json.error?.message ?? `Erreur ${response.status}`));
    }
    return json;
  }
}
