'use client';

import { campaignsApi } from '@/lib/api/services';
import { useResource } from '@/lib/hooks/use-resource';

/** Canaux d'envoi et s'ils envoient vraiment (le backend le sait : fournisseur configuré ou non). */
export function useChannelLive(): Record<string, boolean> {
  const channels = useResource(() => campaignsApi.channels().catch(() => []), []);
  return Object.fromEntries((channels.data ?? []).map((c) => [c.channel, c.live]));
}

export function channelHint(channel: string, live: boolean | undefined): string {
  if (channel === 'web') return 'Le message ouvre une conversation dans l’espace du candidat.';
  if (channel === 'whatsapp' && live) {
    return 'Envoi réel sur WhatsApp. Un candidat qui n’a pas écrit depuis 24 h reçoit d’abord le modèle approuvé par Meta ; '
      + 'votre relance part à sa première réponse, puis l’assistant continue la conversation.';
  }
  return 'Aucun fournisseur branché pour ce canal : l’envoi est simulé et noté comme tel.';
}
