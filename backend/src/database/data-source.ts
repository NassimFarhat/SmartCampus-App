import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { InitialSchema1733950000000 } from './migrations/1733950000000-initial-schema';
import { WhatsAppChannel1734100000000 } from './migrations/1734100000000-whatsapp-channel';

/** Source de données pour la ligne de commande TypeORM (npm run migration:run). */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  migrations: [InitialSchema1733950000000, WhatsAppChannel1734100000000],
  migrationsTableName: 'app_migrations',
});
