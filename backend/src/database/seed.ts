import 'reflect-metadata';
import { Client } from 'pg';

/**
 * Données de démonstration (facultatives) : quelques candidats fictifs pour essayer les campagnes. Rien n'est
 * ajouté si la table contient déjà des candidats. Les formations et les frais viennent de la base partagée avec
 * le service IA ; ce script n'y touche pas.
 */
const DEMO = [
  { firstName: 'Yassine', lastName: 'Démo', phone: '+216 20 000 001', bacSection: 'Sciences techniques', school: 'IIT', interests: '{informatique}' },
  { firstName: 'Nour', lastName: 'Démo', email: 'nour.demo@exemple.tn', bacSection: 'Économie et gestion', school: 'ISB', interests: '{gestion}' },
  { firstName: 'Mariem', lastName: 'Démo', email: 'mariem.demo@exemple.tn', bacSection: 'Mathématiques', school: 'IIT', interests: '{génie civil}' },
  { firstName: 'Omar', lastName: 'Démo', phone: '+216 20 000 004', bacSection: 'Sciences expérimentales', school: 'ISB', interests: '{}' },
];

async function main(): Promise<void> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const { rows } = await db.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM app_candidates');
    if (rows[0].n > 0) {
      console.log(`Déjà ${rows[0].n} candidat(s) : rien n’est ajouté.`);
      return;
    }
    for (const c of DEMO) {
      await db.query(
        `INSERT INTO app_candidates ("firstName", "lastName", email, phone, "bacSection", school, interests) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [c.firstName, c.lastName, c.email ?? null, c.phone ?? null, c.bacSection, c.school, c.interests],
      );
    }
    console.log(`${DEMO.length} candidats de démonstration ajoutés.`);
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(`Échec : ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
