import { Page, PageQuery } from '../../../common/domain/page';

export const CAMPAIGN_CHANNELS = ['web', 'email', 'sms', 'whatsapp'] as const;
export const CAMPAIGN_LANGS = ['fr', 'en', 'arabizi', 'ar'] as const;
export const CAMPAIGN_PHASES = ['preinscription', 'inscription'] as const;
export type CampaignChannel = (typeof CAMPAIGN_CHANNELS)[number];
export type CampaignLang = (typeof CAMPAIGN_LANGS)[number];
export type CampaignPhase = (typeof CAMPAIGN_PHASES)[number];

/** draft → generating → ready → sent (une campagne prête peut être regénérée ou envoyée). */
export type CampaignStatus = 'draft' | 'generating' | 'ready' | 'sent';

/**
 * pending : à rédiger ; generated : rédigé, à relire ; failed : rédaction ou envoi impossible ; skipped : écarté
 * (STOP, pas de contact) ; sent : remis ; simulated : envoi simulé (aucun fournisseur branché pour ce canal).
 */
export type MessageStatus = 'pending' | 'generated' | 'failed' | 'skipped' | 'sent' | 'simulated';

export interface Campaign {
  id: string;
  name: string;
  channel: CampaignChannel;
  lang: CampaignLang;
  phase: CampaignPhase;
  status: CampaignStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignRecipient {
  id: string;
  userId: string | null;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  optOut: boolean;
}

export interface CampaignMessage {
  id: string;
  campaignId: string;
  candidateId: string;
  content: string | null;
  status: MessageStatus;
  error: string | null;
  sentAt: Date | null;
  createdAt: Date;
  candidate?: CampaignRecipient;
}

export interface CampaignSummary extends Campaign {
  counts: Partial<Record<MessageStatus, number>>;
  recipients: number;
}

export type CampaignData = Pick<Campaign, 'name' | 'channel' | 'lang' | 'phase'>;
export type MessagePatch = Partial<Pick<CampaignMessage, 'content' | 'status' | 'error' | 'sentAt'>>;

export abstract class CampaignRepository {
  abstract create(data: CampaignData, candidateIds: string[]): Promise<Campaign>;
  abstract list(page: PageQuery): Promise<Page<CampaignSummary>>;
  abstract findById(id: string): Promise<CampaignSummary | null>;
  abstract setStatus(id: string, status: CampaignStatus): Promise<void>;
  abstract messages(campaignId: string, statuses?: MessageStatus[]): Promise<CampaignMessage[]>;
  abstract findMessage(campaignId: string, messageId: string): Promise<CampaignMessage | null>;
  abstract updateMessage(messageId: string, patch: MessagePatch): Promise<void>;
  abstract delete(id: string): Promise<boolean>;
  abstract count(): Promise<{ total: number; sent: number }>;
}
