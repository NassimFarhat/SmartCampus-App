import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { AiModule } from './modules/ai/ai.module';
import { AuthModule } from './modules/auth/auth.module';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { CandidatesModule } from './modules/candidates/candidates.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { FaqModule } from './modules/faq/faq.module';
import { FormationsModule } from './modules/formations/formations.module';
import { HealthModule } from './modules/health/health.module';
import { StatsModule } from './modules/stats/stats.module';
import { UsersModule } from './modules/users/users.module';
import { WhatsAppModule } from './modules/whatsapp/whatsapp.module';

/** Racine : configuration, base, limites de débit, événements, puis un module par domaine métier. */
@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
    UsersModule,
    AuthModule,
    FormationsModule,
    CandidatesModule,
    AiModule,
    ConversationsModule,
    CampaignsModule,
    FaqModule,
    WhatsAppModule,
    StatsModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
