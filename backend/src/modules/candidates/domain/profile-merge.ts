import { School } from '../../formations/domain/formation';
import { Candidate, CandidateData, STAGES, Stage } from './candidate';

/**
 * Règle métier pure (sans base ni framework) : ce que l'assistant a lu dans la conversation complète la fiche.
 * Le candidat qui se corrige l'emporte (la dernière valeur lue remplace la précédente) ; un champ que la
 * conversation ne dit pas reste tel quel. Un « STOP » n'est jamais annulé par la conversation : seul l'admin peut le lever.
 */
export function profileUpdates(candidate: Candidate, profile: Record<string, unknown>, stage: string,
  handoff: boolean, optOut: boolean): Partial<CandidateData> {
  const updates: Partial<CandidateData> = {};
  const text = (key: string) => (typeof profile[key] === 'string' && (profile[key] as string).trim()) || null;
  const firstName = text('prenom');
  if (firstName && firstName !== candidate.firstName && !candidate.userId) updates.firstName = firstName.slice(0, 60);
  const bac = text('bac');
  if (bac && bac !== candidate.bacSection) updates.bacSection = bac.slice(0, 60);
  const school = text('ecole');
  if (school === School.IIT || school === School.ISB) updates.school = school;
  const average = Number(profile.moyenne);
  if (Number.isFinite(average) && average > 0 && average <= 20 && average !== candidate.average) updates.average = average;
  const status = text('statut');
  if (status === 'national' || status === 'international') updates.status = status;
  const interests = toList(profile.interet);
  if (interests.length && interests.join('|') !== candidate.interests.join('|')) updates.interests = interests.slice(0, 5);
  if ((STAGES as readonly string[]).includes(stage) && stage !== candidate.stage) {
    updates.stage = stage as Stage;
  }
  if (handoff && !candidate.handoff) updates.handoff = true;
  if (optOut && !candidate.optOut) updates.optOut = true;
  return updates;
}

function toList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim());
  if (typeof value === 'string' && value.trim()) return value.split(/[,;]/).map((v) => v.trim()).filter(Boolean);
  return [];
}

/** Profil connu envoyé au service IA : il ne redemande jamais ce que la plateforme sait déjà. */
export function knownProfile(candidate: Candidate) {
  return {
    first_name: candidate.firstName || null,
    bac_section: candidate.bacSection,
    interests: candidate.interests.slice(0, 5),
    school: candidate.school,
    average: candidate.average,
    status: candidate.status,
  };
}
