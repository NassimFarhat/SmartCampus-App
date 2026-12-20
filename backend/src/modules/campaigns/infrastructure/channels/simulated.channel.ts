import { Logger } from '@nestjs/common';
import { CampaignChannel, CampaignRecipient } from '../../domain/campaign';
import { Delivery, OutboundChannel } from '../../domain/outbound-channel';

/**
 * Canal sans fournisseur branché (e-mail, SMS, WhatsApp) : le message est rédigé, relu et journalisé, mais pas
 * réellement remis ; son état « simulated » le dit dans l'interface. Un vrai fournisseur remplacera cette classe.
 */
export class SimulatedChannel extends OutboundChannel {
  private readonly logger = new Logger(SimulatedChannel.name);
  readonly live = false;

  constructor(readonly channel: CampaignChannel, private readonly contact: 'email' | 'phone') { super(); }

  unreachable(recipient: CampaignRecipient): string | null {
    if (this.contact === 'email') return recipient.email ? null : 'Pas d’adresse e-mail.';
    return recipient.phone ? null : 'Pas de numéro de téléphone.';
  }

  async deliver(recipient: CampaignRecipient, content: string): Promise<Delivery> {
    const to = this.contact === 'email' ? recipient.email : recipient.phone;
    this.logger.log(`[${this.channel}] envoi simulé à ${to} (${content.length} caractères)`);
    return { status: 'simulated', detail: `Aucun fournisseur ${this.channel} configuré.` };
  }
}
