import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Canal WhatsApp : une conversation peut appartenir à un candidat sans compte sur la plateforme (userId vide),
 * et le numéro de téléphone normalisé sert à retrouver sa fiche.
 */
export class WhatsAppChannel1734100000000 implements MigrationInterface {
  name = 'WhatsAppChannel1734100000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE app_conversations ALTER COLUMN "userId" DROP NOT NULL`);
    await q.query(`ALTER TABLE app_candidates ADD COLUMN "phoneKey" varchar(20)`);
    await q.query(`CREATE INDEX app_candidates_phone_key ON app_candidates ("phoneKey")`);
    // mêmes règles que normalizePhone (candidates/domain/phone.ts) pour les fiches déjà en base
    await q.query(`UPDATE app_candidates c SET "phoneKey" = CASE WHEN length(x.d) = 8 THEN '216' || x.d ELSE x.d END
      FROM (SELECT id, regexp_replace(regexp_replace(phone, '\\D', '', 'g'), '^00', '') AS d FROM app_candidates
            WHERE phone IS NOT NULL) x WHERE c.id = x.id AND x.d <> ''`);
    await q.query(`CREATE INDEX app_messages_wa_id ON app_messages ((meta->>'waMessageId'))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX app_messages_wa_id`);
    await q.query(`DROP INDEX app_candidates_phone_key`);
    await q.query(`ALTER TABLE app_candidates DROP COLUMN "phoneKey"`);
    await q.query(`DELETE FROM app_conversations WHERE "userId" IS NULL`);
    await q.query(`ALTER TABLE app_conversations ALTER COLUMN "userId" SET NOT NULL`);
  }
}
