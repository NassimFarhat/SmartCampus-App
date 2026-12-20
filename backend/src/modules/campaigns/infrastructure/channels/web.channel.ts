import { Injectable } from '@nestjs/common';
import { ConversationRepository } from '../../../conversations/domain/conversation';
import { CampaignRecipient } from '../../domain/campaign';
import { Delivery, OutboundChannel } from '../../domain/outbound-channel';

/**
 * Canal web (réel) : le message ouvre une conversation dans l'espace du candidat ; quand il répond, l'assistant
 * a ce premier message dans l'historique.
 */
@Injectable()
export class WebChannel extends OutboundChannel {
  readonly channel = 'web' as const;
  readonly live = true;

  constructor(private readonly conversations: ConversationRepository) { super(); }

  unreachable(recipient: CampaignRecipient): string | null {
    return recipient.userId ? null : 'Pas de compte sur la plateforme.';
  }

  async deliver(recipient: CampaignRecipient, content: string, context: { campaignId: string; campaignName: string }): Promise<Delivery> {
    const conversation = await this.conversations.create({
      userId: recipient.userId!, candidateId: recipient.id, title: context.campaignName.slice(0, 200), channel: 'campagne',
    });
    await this.conversations.addMessage(conversation.id, 'assistant', content, { campaignId: context.campaignId });
    return { status: 'sent', detail: conversation.id };
  }
}
