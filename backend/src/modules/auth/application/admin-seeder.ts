import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { AppConfig } from '../../../config/app-config';
import { AuthService } from './auth.service';

/** Au démarrage : crée le premier compte administrateur si la base n'en a aucun. */
@Injectable()
export class AdminSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminSeeder.name);

  constructor(private readonly auth: AuthService, private readonly config: AppConfig) {}

  async onApplicationBootstrap(): Promise<void> {
    const { adminEmail, adminPassword } = this.config;
    if (!adminEmail || !adminPassword) return;
    if (await this.auth.ensureAdmin(adminEmail, adminPassword)) {
      this.logger.log(`Compte administrateur créé : ${adminEmail}`);
    }
  }
}
