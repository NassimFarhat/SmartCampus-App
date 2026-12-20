import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { CandidatesModule } from '../candidates/candidates.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { WhatsAppChannel } from '../whatsapp/application/whatsapp.channel';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { CampaignsService } from './application/campaigns.service';
import { CampaignRepository } from './domain/campaign';
import { OUTBOUND_CHANNELS } from './domain/outbound-channel';
import { CampaignMessageOrmEntity, CampaignOrmEntity } from './infrastructure/campaign.orm-entity';
import { SimulatedChannel } from './infrastructure/channels/simulated.channel';
import { WebChannel } from './infrastructure/channels/web.channel';
import { TypeOrmCampaignRepository } from './infrastructure/typeorm-campaign.repository';
import { CampaignsController } from './presentation/campaigns.controller';

@Module({
  imports: [TypeOrmModule.forFeature([CampaignOrmEntity, CampaignMessageOrmEntity]), AiModule, CandidatesModule, ConversationsModule, WhatsAppModule],
  controllers: [CampaignsController],
  providers: [
    CampaignsService,
    WebChannel,
    { provide: CampaignRepository, useClass: TypeOrmCampaignRepository },
    {
      provide: OUTBOUND_CHANNELS,
      inject: [WebChannel, WhatsAppChannel],
      useFactory: (web: WebChannel, whatsapp: WhatsAppChannel) => [
        web, whatsapp, new SimulatedChannel('email', 'email'), new SimulatedChannel('sms', 'phone'),
      ],
    },
  ],
  exports: [CampaignRepository],
})
export class CampaignsModule {}
