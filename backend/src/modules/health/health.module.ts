import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { HealthController } from './health.controller';

@Module({ imports: [AiModule, WhatsAppModule], controllers: [HealthController] })
export class HealthModule {}
