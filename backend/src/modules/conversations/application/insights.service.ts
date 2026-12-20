import { Injectable } from '@nestjs/common';
import { AiAdministration } from '../../ai/domain/ai.ports';
import { ConversationRepository, UnansweredQuestion } from '../domain/conversation';

const MAX_QUESTIONS = 500; // borne du service IA (/admin/gaps)

export interface GapCluster {
  label: string;
  size: number;
  examples: string[];
}

/**
 * Lacunes de la base : les questions auxquelles l'assistant n'a pas su répondre (il s'est abstenu), regroupées
 * par le sens par le service IA. L'admin y voit quoi ajouter (FAQ, document, page du site).
 */
@Injectable()
export class InsightsService {
  constructor(private readonly conversations: ConversationRepository, private readonly ai: AiAdministration) {}

  unanswered(limit = 100): Promise<UnansweredQuestion[]> { return this.conversations.unanswered(limit); }

  async gaps(k?: number): Promise<{ questions: number; clusters: GapCluster[] }> {
    const questions = [...new Set((await this.conversations.unanswered(MAX_QUESTIONS)).map((q) => q.question))];
    if (!questions.length) return { questions: 0, clusters: [] };
    const result = (await this.ai.gaps(questions, k)) as { clusters?: GapCluster[] };
    return { questions: questions.length, clusters: result.clusters ?? [] };
  }
}
