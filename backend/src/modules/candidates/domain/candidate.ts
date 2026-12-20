import { Page, PageQuery } from '../../../common/domain/page';
import { School } from '../../formations/domain/formation';

export const STAGES = ['decouverte', 'conseil', 'decision', 'refus'] as const;
export type Stage = (typeof STAGES)[number];
export type CandidateStatus = 'national' | 'international';

/** Fiche d'un candidat (prospect) : remplie par l'admin, par le candidat, et par ce que l'assistant lit dans le chat. */
export interface Candidate {
  id: string;
  userId: string | null;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  bacSection: string | null;
  average: number | null;
  interests: string[];
  school: School | null;
  status: CandidateStatus | null;
  stage: Stage;
  optOut: boolean;     // a répondu STOP : plus aucune relance
  handoff: boolean;    // a demandé une personne : à rappeler par l'équipe
  createdAt: Date;
  updatedAt: Date;
}

export type CandidateData = Omit<Candidate, 'id' | 'createdAt' | 'updatedAt'>;

export interface CandidateFilter {
  ids?: string[];
  search?: string;
  school?: School;
  stage?: Stage;
  optOut?: boolean;
  handoff?: boolean;
}

export abstract class CandidateRepository {
  abstract list(filter: CandidateFilter, page: PageQuery): Promise<Page<Candidate>>;
  abstract listAll(filter: CandidateFilter): Promise<Candidate[]>;
  abstract findById(id: string): Promise<Candidate | null>;
  abstract findByUserId(userId: string): Promise<Candidate | null>;
  /** Fiche dont le téléphone donne la même clé (normalizePhone). */
  abstract findByPhone(phone: string): Promise<Candidate | null>;
  abstract create(data: Partial<CandidateData> & Pick<CandidateData, 'firstName'>): Promise<Candidate>;
  abstract update(id: string, data: Partial<CandidateData>): Promise<Candidate | null>;
  abstract delete(id: string): Promise<boolean>;
  abstract stats(): Promise<{ total: number; optOut: number; handoff: number; byStage: Record<string, number> }>;
}
