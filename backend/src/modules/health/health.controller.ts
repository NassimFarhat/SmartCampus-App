import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Public } from '../../common/auth/decorators';
import { AiAssistant } from '../ai/domain/ai.ports';
import { WhatsAppGateway } from '../whatsapp/domain/whatsapp';

/** État de la chaîne : base PostgreSQL et service IA (le front l'affiche ; un script de lancement l'attend). */
@ApiTags('Santé')
@Public()
@Controller('api/health')
export class HealthController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly ai: AiAssistant,
    private readonly whatsapp: WhatsAppGateway,
  ) {}

  @Get()
  async check() {
    const [database, ai] = await Promise.all([
      this.db.query('SELECT 1').then(() => ({ ok: true }), (e: Error) => ({ ok: false, detail: e.message })),
      this.ai.health().then((h) => ({ ok: h.status === 'ok' && h.llm_reachable, ...h }), (e: Error) => ({ ok: false, detail: e.message })),
    ]);
    return {
      status: database.ok && ai.ok ? 'ok' : 'degraded', backend: { ok: true }, database, ai,
      whatsapp: { configured: this.whatsapp.configured },
    };
  }
}
