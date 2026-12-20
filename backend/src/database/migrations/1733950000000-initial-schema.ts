import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Schéma du backend. « formations » et « fees » sont partagées avec le service IA (SmartCampus-LLM) : mêmes
 * colonnes que smartcampus/storage/postgres_store.py, créées seulement si elles n'existent pas encore. Les tables
 * propres au backend sont préfixées « app_ » pour ne gêner aucune autre application de la même base.
 */
export class InitialSchema1733950000000 implements MigrationInterface {
  name = 'InitialSchema1733950000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS formations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school varchar(8) NOT NULL, name varchar(200) NOT NULL,
      level varchar(32) NOT NULL, description text, admission text, url varchar(500), active boolean NOT NULL DEFAULT true,
      "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE IF NOT EXISTS fees (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "formationId" uuid REFERENCES formations(id) ON DELETE CASCADE,
      label varchar(120) NOT NULL, amount numeric(10,3) NOT NULL, currency varchar(8) NOT NULL, period varchar(40),
      "academicYear" varchar(20), "sourceUrl" varchar(500), "updatedAt" timestamp NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE app_users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email varchar(200) NOT NULL UNIQUE, "fullName" varchar(120) NOT NULL,
      role varchar(16) NOT NULL, "passwordHash" varchar(100) NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE app_candidates (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "userId" uuid UNIQUE REFERENCES app_users(id) ON DELETE SET NULL,
      "firstName" varchar(60) NOT NULL, "lastName" varchar(60), email varchar(200), phone varchar(30),
      "bacSection" varchar(60), average numeric(4,2), interests text[] NOT NULL DEFAULT '{}', school varchar(8),
      status varchar(16), stage varchar(16) NOT NULL DEFAULT 'decouverte', "optOut" boolean NOT NULL DEFAULT false,
      handoff boolean NOT NULL DEFAULT false, "createdAt" timestamptz NOT NULL DEFAULT now(),
      "updatedAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE app_conversations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "userId" uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      "candidateId" uuid REFERENCES app_candidates(id) ON DELETE SET NULL, title varchar(200) NOT NULL,
      channel varchar(16) NOT NULL DEFAULT 'web', status varchar(16) NOT NULL DEFAULT 'open',
      "createdAt" timestamptz NOT NULL DEFAULT now(), "lastMessageAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE app_messages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "conversationId" uuid NOT NULL REFERENCES app_conversations(id) ON DELETE CASCADE, role varchar(16) NOT NULL,
      content text NOT NULL, meta jsonb NOT NULL DEFAULT '{}', "createdAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE INDEX app_messages_conversation ON app_messages ("conversationId", "createdAt")`);
    await q.query(`CREATE TABLE app_campaigns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(120) NOT NULL, channel varchar(16) NOT NULL,
      lang varchar(8) NOT NULL, phase varchar(16) NOT NULL, status varchar(16) NOT NULL DEFAULT 'draft',
      "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE app_campaign_messages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "campaignId" uuid NOT NULL REFERENCES app_campaigns(id) ON DELETE CASCADE,
      "candidateId" uuid NOT NULL REFERENCES app_candidates(id) ON DELETE CASCADE, content text,
      status varchar(16) NOT NULL DEFAULT 'pending', error text, "sentAt" timestamptz,
      "createdAt" timestamptz NOT NULL DEFAULT now(), UNIQUE ("campaignId", "candidateId"))`);
    await q.query(`CREATE TABLE app_faq (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), question text NOT NULL, answer text NOT NULL, school varchar(8),
      published boolean NOT NULL DEFAULT true, "syncedAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now(),
      "updatedAt" timestamptz NOT NULL DEFAULT now())`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const table of ['app_faq', 'app_campaign_messages', 'app_campaigns', 'app_messages', 'app_conversations',
      'app_candidates', 'app_users']) {
      await q.query(`DROP TABLE IF EXISTS ${table}`);
    }
  }
}
