import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from '../config/app-config';
import { InitialSchema1733950000000 } from './migrations/1733950000000-initial-schema';
import { WhatsAppChannel1734100000000 } from './migrations/1734100000000-whatsapp-channel';

/** Connexion PostgreSQL ; le schéma n'est jamais « synchronisé » à l'aveugle : il vient des migrations. */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        type: 'postgres',
        url: config.databaseUrl,
        autoLoadEntities: true,
        synchronize: false,
        migrations: [InitialSchema1733950000000, WhatsAppChannel1734100000000],
        migrationsRun: true,
        migrationsTableName: 'app_migrations',
      }),
    }),
  ],
})
export class DatabaseModule {}
