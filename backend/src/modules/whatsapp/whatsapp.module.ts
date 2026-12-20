import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { CandidatesModule } from '../candidates/candidates.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { WhatsAppChannel } from './application/whatsapp.channel';
import { WhatsAppConversations } from './application/whatsapp-conversations';
import { WhatsAppService } from './application/whatsapp.service';
import { WhatsAppGateway } from './domain/whatsapp';
import { MetaWhatsAppGateway } from './infrastructure/meta-whatsapp.gateway';
import { WhatsAppAdminController } from './presentation/whatsapp-admin.controller';
import { WhatsAppWebhookController } from './presentation/whatsapp-webhook.controller';

/** Canal WhatsApp (API Cloud de Meta) : conversation avec l'assistant et envoi des relances. */
@Module({
  imports: [AiModule, CandidatesModule, ConversationsModule],
  controllers: [WhatsAppWebhookController, WhatsAppAdminController],
  providers: [
    WhatsAppService, WhatsAppConversations, WhatsAppChannel,
    { provide: WhatsAppGateway, useClass: MetaWhatsAppGateway },
  ],
  exports: [WhatsAppChannel, WhatsAppGateway],
})
export class WhatsAppModule {}
