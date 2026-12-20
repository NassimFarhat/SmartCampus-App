import { Injectable, Logger } from '@nestjs/common';
import { normalizePhone } from '../../candidates/domain/phone';
import { CandidateRepository } from '../../candidates/domain/candidate';
import { CampaignRecipient } from '../../campaigns/domain/campaign';
import { Delivery, OutboundChannel } from '../../campaigns/domain/outbound-channel';
import { ConversationRepository } from '../../conversations/domain/conversation';
import { SESSION_WINDOW_MS, splitForWhatsApp, WhatsAppGateway } from '../domain/whatsapp';
import { WhatsAppConversations, WHATSAPP_CHANNEL } from './whatsapp-conversations';

/**
 * Canal WhatsApp des campagnes (Stratégie). Configuré : vrai envoi. Le candidat a écrit dans les dernières 24 h :
 * la relance part telle quelle ; sinon le modèle approuvé part, et la relance attend sa première réponse.
 * Pas configuré : envoi simulé, comme les autres canaux sans fournisseur.
 */
@Injectable()
export class WhatsAppChannel extends OutboundChannel {
  readonly channel = 'whatsapp' as const;
  private readonly logger = new Logger(WhatsAppChannel.name);

  constructor(
    private readonly gateway: WhatsAppGateway,
    private readonly threads: WhatsAppConversations,
    private readonly conversations: ConversationRepository,
    private readonly candidates: CandidateRepository,
  ) { super(); }

  get live(): boolean { return this.gateway.configured; }

  unreachable(recipient: CampaignRecipient): string | null {
    return normalizePhone(recipient.phone) ? null : 'Pas de numéro de téléphone.';
  }

  async deliver(recipient: CampaignRecipient, content: string, context: { campaignId: string; campaignName: string }): Promise<Delivery> {
    const to = normalizePhone(recipient.phone)!;
    if (!this.gateway.configured) {
      this.logger.log(`[whatsapp] envoi simulé à +${to} (${content.length} caractères)`);
      return { status: 'simulated', detail: 'WhatsApp n’est pas configuré.' };
    }
    const candidate = (await this.candidates.findById(recipient.id))!;
    const conversation = await this.threads.conversationFor(candidate);
    const lastInbound = await this.conversations.lastInboundAt(candidate.id, WHATSAPP_CHANNEL);
    const windowOpen = lastInbound !== null && Date.now() - lastInbound.getTime() < SESSION_WINDOW_MS;
    if (windowOpen) {
      for (const part of splitForWhatsApp(content)) await this.gateway.sendText(to, part);
      await this.conversations.addMessage(conversation.id, 'assistant', content, { campaignId: context.campaignId });
      return { status: 'sent', detail: conversation.id };
    }
    await this.gateway.sendTemplate(to);
    await this.conversations.addMessage(conversation.id, 'assistant', content, { campaignId: context.campaignId, waPending: true });
    return { status: 'sent', detail: 'Modèle envoyé ; la relance part dès que le candidat répond.' };
  }
}
