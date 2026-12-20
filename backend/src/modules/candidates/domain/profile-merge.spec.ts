import { School } from '../../formations/domain/formation';
import { Candidate } from './candidate';
import { knownProfile, profileUpdates } from './profile-merge';

const base: Candidate = {
  id: 'c1', userId: null, firstName: 'Amine', lastName: null, email: null, phone: null, bacSection: null, average: null,
  interests: [], school: null, status: null, stage: 'decouverte', optOut: false, handoff: false, createdAt: new Date(), updatedAt: new Date(),
};

describe('profileUpdates (ce que la conversation apprend du candidat)', () => {
  it('reprend le bac, l’école, la moyenne, les intérêts et l’étape lus dans la conversation', () => {
    const u = profileUpdates(base, { bac: 'technique', ecole: 'IIT', moyenne: 13.5, interet: 'informatique, réseaux' }, 'conseil', false, false);
    expect(u).toEqual({ bacSection: 'technique', school: School.IIT, average: 13.5, interests: ['informatique', 'réseaux'], stage: 'conseil' });
  });

  it('ignore les valeurs absurdes (moyenne hors 0–20, école inconnue)', () => {
    expect(profileUpdates(base, { moyenne: 35, ecole: 'ENIS', statut: 'autre' }, 'inconnue', false, false)).toEqual({});
  });

  it('le candidat qui se corrige l’emporte ; rien ne change si la valeur est la même', () => {
    const known = { ...base, bacSection: 'mathématiques', average: 12 };
    expect(profileUpdates(known, { bac: 'technique', moyenne: 12 }, 'decouverte', false, false)).toEqual({ bacSection: 'technique' });
  });

  it('garde le prénom d’un compte (choisi à l’inscription), pas celui d’une fiche importée', () => {
    expect(profileUpdates({ ...base, userId: 'u1' }, { prenom: 'Sami' }, 'decouverte', false, false)).toEqual({});
    expect(profileUpdates(base, { prenom: 'Sami' }, 'decouverte', false, false)).toEqual({ firstName: 'Sami' });
  });

  it('STOP et demande d’une personne sont notés ; un STOP n’est jamais levé par la conversation', () => {
    expect(profileUpdates(base, {}, 'decouverte', true, true)).toEqual({ handoff: true, optOut: true });
    expect(profileUpdates({ ...base, optOut: true }, {}, 'decouverte', false, false)).toEqual({});
  });
});

describe('knownProfile (profil envoyé au service IA)', () => {
  it('donne les champs attendus par le contrat du service IA', () => {
    expect(knownProfile({ ...base, school: School.ISB, interests: ['a', 'b', 'c', 'd', 'e', 'f'] })).toEqual({
      first_name: 'Amine', bac_section: null, interests: ['a', 'b', 'c', 'd', 'e'], school: 'ISB', average: null, status: null,
    });
  });
});
