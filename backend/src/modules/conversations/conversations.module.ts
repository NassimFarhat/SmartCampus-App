import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { CandidatesModule } from '../candidates/candidates.module';
import { ConversationsService } from './application/conversations.service';
import { InsightsService } from './application/insights.service';
import { ConversationRepository } from './domain/conversation';
import { ConversationOrmEntity, MessageOrmEntity } from './infrastructure/conversation.orm-entity';
import { TypeOrmConversationRepository } from './infrastructure/typeorm-conversation.repository';
import { ConversationsController } from './presentation/conversations.controller';
import { InsightsController } from './presentation/insights.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ConversationOrmEntity, MessageOrmEntity]), AiModule, CandidatesModule],
  controllers: [ConversationsController, InsightsController],
  providers: [ConversationsService, InsightsService, { provide: ConversationRepository, useClass: TypeOrmConversationRepository }],
  exports: [ConversationRepository, ConversationsService],
})
export class ConversationsModule {}
