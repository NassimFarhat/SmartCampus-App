import { Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../common/domain/domain-error';
import { Page, PageQuery } from '../../../common/domain/page';
import { Candidate, CandidateData, CandidateFilter, CandidateRepository } from '../domain/candidate';
import { profileUpdates } from '../domain/profile-merge';

export type CandidateInput = Partial<Omit<CandidateData, 'userId'>> & { firstName: string };

/** Cas d'usage des fiches candidats (administration, candidat lui-même, effets d'une conversation). */
@Injectable()
export class CandidatesService {
  constructor(private readonly candidates: CandidateRepository) {}

  list(filter: CandidateFilter, page: PageQuery): Promise<Page<Candidate>> { return this.candidates.list(filter, page); }

  async get(id: string): Promise<Candidate> {
    const candidate = await this.candidates.findById(id);
    if (!candidate) throw new NotFoundError('Candidat');
    return candidate;
  }

  create(data: CandidateInput): Promise<Candidate> { return this.candidates.create(data); }

  async update(id: string, data: Partial<CandidateData>): Promise<Candidate> {
    const updated = await this.candidates.update(id, data);
    if (!updated) throw new NotFoundError('Candidat');
    return updated;
  }

  async remove(id: string): Promise<void> {
    if (!(await this.candidates.delete(id))) throw new NotFoundError('Candidat');
  }

  /** Import d'une liste de nouveaux bacheliers (fichier CSV lu par le front). */
  async importMany(rows: CandidateInput[]): Promise<{ created: number }> {
    for (const row of rows) await this.candidates.create(row);
    return { created: rows.length };
  }

  /** La fiche du candidat connecté (créée à l'inscription ; recréée si elle a été supprimée). */
  async forUser(userId: string, fullName: string, email: string): Promise<Candidate> {
    return (await this.candidates.findByUserId(userId)) ?? this.createForUser(userId, fullName, email);
  }

  async updateForUser(userId: string, fullName: string, email: string, data: Partial<CandidateData>): Promise<Candidate> {
    const candidate = await this.forUser(userId, fullName, email);
    return (await this.candidates.update(candidate.id, data))!;
  }

  createForUser(userId: string, fullName: string, email: string): Promise<Candidate> {
    const [firstName, ...rest] = fullName.trim().split(/\s+/);
    return this.candidates.create({ userId, firstName: firstName || 'Candidat', lastName: rest.join(' ') || null, email });
  }

  /** Ce que l'assistant a appris dans la conversation (profil, étape, demande d'une personne, STOP). */
  async applyConversation(candidateId: string, profile: Record<string, unknown>, stage: string, handoff: boolean,
    optOut: boolean): Promise<void> {
    const candidate = await this.candidates.findById(candidateId);
    if (!candidate) return;
    const updates = profileUpdates(candidate, profile, stage, handoff, optOut);
    if (Object.keys(updates).length) await this.candidates.update(candidateId, updates);
  }

  stats() { return this.candidates.stats(); }
}
