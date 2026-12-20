/**
 * Clé d'un numéro de téléphone, pour retrouver une fiche à partir de l'expéditeur WhatsApp (« 21623599244 ») :
 * chiffres seulement, sans le préfixe international « 00 » ; un numéro tunisien local (8 chiffres) reçoit 216.
 * « +216 23 599 244 », « 0021623599244 » et « 23 599 244 » donnent la même clé.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  if (!digits) return null;
  return digits.length === 8 ? `216${digits}` : digits;
}
