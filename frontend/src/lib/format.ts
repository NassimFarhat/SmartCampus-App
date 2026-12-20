import { CampaignMessageStatus, CampaignStatus, ConversationStatus, Level, Stage } from './api/types';

const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
const number = new Intl.NumberFormat('fr-FR');

export const formatDateTime = (value: string | number | null | undefined) => (value ? dateTime.format(new Date(value)) : '—');
export const formatDate = (value: string | null | undefined) => (value ? dateOnly.format(new Date(value)) : '—');
export const formatNumber = (value: number | null | undefined) => (value === null || value === undefined ? '—' : number.format(value));
export const formatAmount = (amount: number, currency: string) => `${number.format(amount)} ${currency}`;
export const formatMs = (ms: number | null | undefined) => (ms === null || ms === undefined ? '—' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

export const STAGE_LABEL: Record<Stage, string> = {
  decouverte: 'Découverte', conseil: 'Conseil', decision: 'Décision', refus: 'Refus',
};
export const LEVEL_LABEL: Record<Level, string> = {
  prepa: 'Prépa', licence: 'Licence', ingenieur: 'Cycle ingénieur', mastere: 'Mastère', architecture: 'Architecture', autre: 'Autre',
};
export const CONVERSATION_STATUS_LABEL: Record<ConversationStatus, string> = {
  open: 'Ouverte', handoff: 'À rappeler', closed: 'Fermée',
};
export const CAMPAIGN_STATUS_LABEL: Record<CampaignStatus, string> = {
  draft: 'Brouillon', generating: 'Rédaction en cours', ready: 'Prête à envoyer', sent: 'Envoyée',
};
export const MESSAGE_STATUS_LABEL: Record<CampaignMessageStatus, string> = {
  pending: 'À rédiger', generated: 'Rédigé', failed: 'Échec', skipped: 'Écarté', sent: 'Remis', simulated: 'Envoi simulé',
};
export const CHANNEL_LABEL: Record<string, string> = {
  web: 'Espace candidat', email: 'E-mail', sms: 'SMS', whatsapp: 'WhatsApp', campagne: 'Campagne',
};
export const LANG_LABEL: Record<string, string> = {
  fr: 'Français', en: 'Anglais', arabizi: 'Tunisien (arabizi)', ar: 'Arabe', 'ar-latn': 'Tunisien (arabizi)', 'ar-arab': 'Arabe',
};
export const PHASE_LABEL: Record<string, string> = { preinscription: 'Préinscription', inscription: 'Inscription' };
export const AGENT_LABEL: Record<string, string> = {
  conseiller: 'Conseiller', frais: 'Frais', formations: 'Formations', plan_etudes: 'Plan d’études', admission: 'Admission',
  vie_etudiante: 'Vie étudiante', general: 'Général',
};

/** Texte majoritairement en écriture arabe : affiché de droite à gauche. */
export function isArabicScript(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, '');
  if (!letters) return false;
  const arabic = letters.replace(/[^؀-ۿݐ-ݿ]/g, '').length;
  return arabic / letters.length > 0.5;
}
