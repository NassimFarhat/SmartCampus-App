import { School } from '../../formations/domain/formation';

/** Question fréquente écrite par l'équipe : le backend la garde, le service IA en reçoit une copie qu'il retrouve. */
export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  school: School | null;
  published: boolean;
  syncedAt: Date | null; // version (updatedAt) copiée dans le service IA ; null : jamais copiée
  createdAt: Date;
  updatedAt: Date;
}

export type FaqData = Pick<FaqEntry, 'question' | 'answer' | 'school' | 'published'>;

export abstract class FaqRepository {
  abstract list(filter: { published?: boolean; school?: School }): Promise<FaqEntry[]>;
  abstract findById(id: string): Promise<FaqEntry | null>;
  abstract create(data: FaqData): Promise<FaqEntry>;
  abstract update(id: string, data: Partial<FaqData>): Promise<FaqEntry | null>;
  /** La version actuelle de l'entrée est dans le service IA. */
  abstract markSynced(id: string): Promise<void>;
  abstract delete(id: string): Promise<boolean>;
}

/** Une entrée est à recopier si elle n'a jamais été copiée ou a changé depuis. */
export function needsSync(entry: FaqEntry): boolean {
  return !entry.syncedAt || entry.updatedAt.getTime() > entry.syncedAt.getTime();
}
