import { Module } from '@nestjs/common';
import { CampaignsModule } from '../campaigns/campaigns.module';
import { CandidatesModule } from '../candidates/candidates.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { FaqModule } from '../faq/faq.module';
import { FormationsModule } from '../formations/formations.module';
import { UsersModule } from '../users/users.module';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';

@Module({
  imports: [UsersModule, CandidatesModule, ConversationsModule, FormationsModule, FaqModule, CampaignsModule],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
