import { plainToInstance, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUrl, Max, Min, MinLength, validateSync } from 'class-validator';

/**
 * Variables d'environnement attendues. Le service refuse de démarrer si l'une manque ou est invalide
 * (« fail fast ») : une erreur de configuration se voit au lancement, pas au premier message d'un candidat.
 */
export class EnvironmentVariables {
  @Type(() => Number) @IsInt() @Min(1) @Max(65535) @IsOptional()
  PORT: number = 3001;

  @IsString()
  FRONTEND_ORIGIN = 'http://localhost:3000';

  @IsString()
  DATABASE_URL!: string;

  @IsString() @MinLength(32, { message: 'JWT_SECRET doit faire au moins 32 caractères.' })
  JWT_SECRET!: string;

  @IsString()
  JWT_EXPIRES_IN = '8h';

  @IsString() @IsOptional()
  ADMIN_EMAIL?: string;

  @IsString() @IsOptional() @MinLength(8)
  ADMIN_PASSWORD?: string;

  @IsUrl({ require_tld: false })
  AI_SERVICE_URL = 'http://127.0.0.1:8001';

  @IsString() @IsOptional()
  AI_SERVICE_API_KEY?: string;

  @Type(() => Number) @IsInt() @Min(1000)
  AI_TIMEOUT_MS: number = 120000;

  @Type(() => Number) @IsInt() @Min(0) @Max(50)
  CHAT_HISTORY_MESSAGES: number = 12;

  // WhatsApp Cloud API (Meta) : vide = canal WhatsApp simulé
  @IsString() @IsOptional()
  WHATSAPP_TOKEN?: string;

  @IsString() @IsOptional()
  WHATSAPP_PHONE_NUMBER_ID?: string;

  @IsString() @IsOptional()
  WHATSAPP_APP_SECRET?: string;

  @IsString() @IsOptional()
  WHATSAPP_VERIFY_TOKEN?: string;

  @IsString()
  WHATSAPP_API_VERSION = 'v26.0';

  @IsString()
  WHATSAPP_TEMPLATE = 'hello_world';

  @IsString()
  WHATSAPP_TEMPLATE_LANG = 'en_US';

  /** Fichier où le tunnel écrit son adresse publique (affichée dans l'administration). */
  @IsString() @IsOptional()
  WHATSAPP_PUBLIC_URL_FILE?: string;
}

export function validateEnvironment(config: Record<string, unknown>): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, { enableImplicitConversion: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors.map((e) => Object.values(e.constraints ?? {}).join(', ')).join(' ; ');
    throw new Error(`Configuration invalide : ${details}`);
  }
  return env;
}
