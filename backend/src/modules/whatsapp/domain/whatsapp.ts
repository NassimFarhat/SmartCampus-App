/**
 * WhatsApp Cloud API (Meta), vu par le métier. Règles du canal :
 * - premier message de l'école, ou plus de 24 h après le dernier message du candidat : un modèle approuvé seulement ;
 * - dans les 24 h qui suivent un message du candidat : texte libre (la conversation avec l'assistant).
 */
export const SESSION_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_TEXT_LENGTH = 4096;

export interface WhatsAppInbound {
  id: string;
  from: string;            // numéro de l'expéditeur, chiffres seulement (ex. 21623599244)
  name: string | null;     // nom du profil WhatsApp
  type: string;            // text, audio, image, …
  text: string | null;
  mediaId: string | null;  // message vocal
  at: Date;
}

export interface WhatsAppStatus {
  id: string;
  recipient: string;
  status: string;          // sent, delivered, read, failed
  error: string | null;
}

/** Port vers l'API de Meta (l'adaptateur HTTP le réalise ; les tests le remplacent). */
export abstract class WhatsAppGateway {
  abstract readonly configured: boolean;
  abstract sendText(to: string, body: string): Promise<string>;
  abstract sendTemplate(to: string): Promise<string>;
  abstract markRead(messageId: string): Promise<void>;
  abstract downloadMedia(mediaId: string): Promise<{ content: Buffer; mimeType: string }>;
}

export class WhatsAppError extends Error {
  constructor(readonly code: number | null, message: string) {
    super(message);
  }
}

/** Erreurs de Meta les plus fréquentes pendant la mise en place, expliquées. */
export function explainWhatsAppError(code: number | null, raw: string): string {
  const known: Record<number, string> = {
    190: 'Jeton WhatsApp expiré ou invalide : générez-en un nouveau dans l’application Meta (WHATSAPP_TOKEN).',
    100: 'Paramètre refusé par Meta : vérifiez WHATSAPP_PHONE_NUMBER_ID (l’identifiant du numéro, pas le numéro).',
    131030: 'Ce numéro n’est pas dans la liste des destinataires du numéro de test Meta (5 numéros au plus).',
    131047: 'Plus de 24 h depuis le dernier message du candidat : seul un modèle approuvé peut partir.',
    131026: 'Message non remis : le destinataire n’a pas WhatsApp ou n’accepte pas ce message.',
    132001: 'Modèle inconnu ou pas approuvé dans cette langue (WHATSAPP_TEMPLATE, WHATSAPP_TEMPLATE_LANG).',
  };
  return (code !== null && known[code]) || raw;
}

/** Lit la charge d'un webhook de Meta : messages reçus et états des messages envoyés. */
export function parseWebhook(payload: unknown): { messages: WhatsAppInbound[]; statuses: WhatsAppStatus[] } {
  const messages: WhatsAppInbound[] = [];
  const statuses: WhatsAppStatus[] = [];
  const entries = (payload as { entry?: unknown[] })?.entry ?? [];
  for (const entry of entries as { changes?: { field?: string; value?: Record<string, unknown> }[] }[]) {
    for (const change of entry.changes ?? []) {
      if (change.field !== 'messages' || !change.value) continue;
      const value = change.value as {
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: { id: string; from: string; timestamp?: string; type: string; text?: { body?: string };
          audio?: { id?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string } } }[];
        statuses?: { id: string; recipient_id: string; status: string; errors?: { code?: number; title?: string; message?: string }[] }[];
      };
      const names = new Map((value.contacts ?? []).map((c) => [c.wa_id ?? '', c.profile?.name ?? null]));
      for (const m of value.messages ?? []) {
        const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? null;
        messages.push({
          id: m.id, from: m.from, name: names.get(m.from) ?? null, type: m.type, text: text?.trim() || null,
          mediaId: m.type === 'audio' ? m.audio?.id ?? null : null,
          at: m.timestamp ? new Date(Number(m.timestamp) * 1000) : new Date(),
        });
      }
      for (const s of value.statuses ?? []) {
        const error = s.errors?.[0];
        statuses.push({
          id: s.id, recipient: s.recipient_id, status: s.status,
          error: error ? explainWhatsAppError(error.code ?? null, error.message ?? error.title ?? 'Erreur') : null,
        });
      }
    }
  }
  return { messages, statuses };
}

/** Coupe un texte trop long pour WhatsApp, de préférence entre deux paragraphes. */
export function splitForWhatsApp(text: string, max = MAX_TEXT_LENGTH - 96): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf('\n\n', max);
    if (cut < max / 2) cut = rest.lastIndexOf(' ', max);
    if (cut <= 0) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}
