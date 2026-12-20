import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from './env.validation';

/** Accès typé à la configuration (un seul endroit lit l'environnement). */
@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  get port(): number { return this.config.get('PORT', { infer: true }); }
  get frontendOrigin(): string[] { return this.config.get('FRONTEND_ORIGIN', { infer: true }).split(',').map((o) => o.trim()); }
  get databaseUrl(): string { return this.config.get('DATABASE_URL', { infer: true }); }
  get jwtSecret(): string { return this.config.get('JWT_SECRET', { infer: true }); }
  get jwtExpiresIn(): string { return this.config.get('JWT_EXPIRES_IN', { infer: true }); }
  get adminEmail(): string | undefined { return this.config.get('ADMIN_EMAIL', { infer: true }); }
  get adminPassword(): string | undefined { return this.config.get('ADMIN_PASSWORD', { infer: true }); }
  get aiServiceUrl(): string { return this.config.get('AI_SERVICE_URL', { infer: true }).replace(/\/+$/, ''); }
  get aiServiceApiKey(): string | undefined { return this.config.get('AI_SERVICE_API_KEY', { infer: true }); }
  get aiTimeoutMs(): number { return this.config.get('AI_TIMEOUT_MS', { infer: true }); }
  get chatHistoryMessages(): number { return this.config.get('CHAT_HISTORY_MESSAGES', { infer: true }); }

  /** Réglages WhatsApp ; `configured` faux tant que le jeton ou l'identifiant du numéro manque. */
  get whatsapp() {
    const value = (key: keyof EnvironmentVariables) => ((this.config.get(key, { infer: true }) as string | undefined) ?? '').trim();
    const token = value('WHATSAPP_TOKEN');
    const phoneNumberId = value('WHATSAPP_PHONE_NUMBER_ID');
    return {
      configured: token !== '' && phoneNumberId !== '',
      token,
      phoneNumberId,
      appSecret: value('WHATSAPP_APP_SECRET'),
      verifyToken: value('WHATSAPP_VERIFY_TOKEN'),
      apiVersion: value('WHATSAPP_API_VERSION') || 'v26.0',
      template: value('WHATSAPP_TEMPLATE') || 'hello_world',
      templateLang: value('WHATSAPP_TEMPLATE_LANG') || 'en_US',
      publicUrlFile: value('WHATSAPP_PUBLIC_URL_FILE'),
    };
  }
}
