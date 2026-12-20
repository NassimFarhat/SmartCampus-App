import { CampaignChannel, CampaignRecipient } from './campaign';

export interface Delivery {
  status: 'sent' | 'simulated';
  detail?: string;
}

/**
 * Stratégie d'envoi d'un canal (patron Stratégie) : une classe par canal, choisie à l'exécution.
 * Brancher un vrai fournisseur (SMS, e-mail) = ajouter une classe, sans toucher au cas d'usage (ouvert/fermé).
 */
export abstract class OutboundChannel {
  abstract readonly channel: CampaignChannel;
  /** Vrai envoi (faux : envoi simulé, faute de fournisseur configuré). */
  abstract readonly live: boolean;
  /** Pourquoi ce destinataire ne peut pas être joint sur ce canal (null : il peut l'être). */
  abstract unreachable(recipient: CampaignRecipient): string | null;
  abstract deliver(recipient: CampaignRecipient, content: string, context: { campaignId: string; campaignName: string }): Promise<Delivery>;
}

export const OUTBOUND_CHANNELS = Symbol('OUTBOUND_CHANNELS');
