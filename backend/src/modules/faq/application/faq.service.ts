import { Injectable, Logger } from '@nestjs/common';
import { NotFoundError, ServiceUnavailableError } from '../../../common/domain/domain-error';
import { AiAdministration } from '../../ai/domain/ai.ports';
import { School } from '../../formations/domain/formation';
import { FaqData, FaqEntry, FaqRepository, needsSync } from '../domain/faq';

export type FaqView = FaqEntry & { synced: boolean };

/**
 * La FAQ de l'équipe. Le backend est la source de vérité ; chaque changement est recopié dans le service IA
 * (qui l'indexe et la retrouve comme un passage). Si le service IA est arrêté, l'entrée est gardée et marquée
 * « non synchronisée » : « Synchroniser » la recopie plus tard.
 */
@Injectable()
export class FaqService {
  private readonly logger = new Logger(FaqService.name);

  constructor(private readonly faq: FaqRepository, private readonly ai: AiAdministration) {}

  async published(school?: School): Promise<FaqEntry[]> { return this.faq.list({ published: true, school }); }

  async all(): Promise<FaqView[]> { return (await this.faq.list({})).map(view); }

  async create(data: FaqData): Promise<FaqView> { return this.push(await this.faq.create(data)); }

  async update(id: string, data: Partial<FaqData>): Promise<FaqView> {
    const entry = await this.faq.update(id, data);
    if (!entry) throw new NotFoundError('Question');
    return this.push(entry);
  }

  /** Retirée du service IA d'abord : une question supprimée ne doit plus jamais être servie. */
  async remove(id: string): Promise<void> {
    if (!(await this.faq.findById(id))) throw new NotFoundError('Question');
    try {
      await this.ai.deleteFaq(id);
    } catch (error) {
      if (!(error instanceof ServiceUnavailableError && error.status === 404)) throw error;
    }
    await this.faq.delete(id);
  }

  async syncAll(): Promise<{ synced: number; failed: number }> {
    let synced = 0;
    let failed = 0;
    for (const entry of (await this.faq.list({})).filter(needsSync)) {
      if ((await this.push(entry)).synced) synced++;
      else failed++;
    }
    return { synced, failed };
  }

  private async push(entry: FaqEntry): Promise<FaqView> {
    try {
      await this.ai.upsertFaq({ id: entry.id, question: entry.question, answer: entry.answer, school: entry.school, published: entry.published });
      await this.faq.markSynced(entry.id);
      return view({ ...entry, syncedAt: entry.updatedAt });
    } catch (error) {
      if (!(error instanceof ServiceUnavailableError)) throw error;
      this.logger.warn(`FAQ ${entry.id} gardée sans copie dans le service IA : ${error.message}`);
      return view(entry);
    }
  }
}

function view(entry: FaqEntry): FaqView {
  return { ...entry, synced: !needsSync(entry) };
}
