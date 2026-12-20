import { Module } from '@nestjs/common';
import { AiAdministration, AiAssistant } from './domain/ai.ports';
import { AiHttpClient } from './infrastructure/ai-http.client';
import { HttpAiAdministrationAdapter } from './infrastructure/http-ai-administration.adapter';
import { HttpAiAssistantAdapter } from './infrastructure/http-ai-assistant.adapter';
import { AiAdminController } from './presentation/ai-admin.controller';

/**
 * Intégration du service IA. Les autres modules dépendent des ports AiAssistant / AiAdministration, jamais de HTTP :
 * les tests les remplacent par des doublures (inversion des dépendances).
 */
@Module({
  controllers: [AiAdminController],
  providers: [
    AiHttpClient,
    { provide: AiAssistant, useClass: HttpAiAssistantAdapter },
    { provide: AiAdministration, useClass: HttpAiAdministrationAdapter },
  ],
  exports: [AiAssistant, AiAdministration],
})
export class AiModule {}
