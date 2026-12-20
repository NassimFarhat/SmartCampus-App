import { normalizePhone } from './phone';

describe('normalizePhone', () => {
  it('donne la même clé quelle que soit l’écriture du numéro', () => {
    for (const n of ['+216 23 599 244', '0021623599244', '23 599 244', '21623599244', '216-23-599-244']) {
      expect(normalizePhone(n)).toBe('21623599244');
    }
  });

  it('garde les numéros étrangers tels quels (chiffres seulement)', () => {
    expect(normalizePhone('+33 6 12 34 56 78')).toBe('33612345678');
  });

  it('rien pour un numéro vide', () => {
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone(' - ')).toBeNull();
  });
});
