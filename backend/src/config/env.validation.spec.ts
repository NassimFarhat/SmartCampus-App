import 'reflect-metadata';
import { validateEnvironment } from './env.validation';

const base = { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5433/db', JWT_SECRET: 'x'.repeat(32) };

describe('validateEnvironment (refus de démarrer sur une configuration invalide)', () => {
  it('convertit les nombres lus dans le fichier .env (toujours des chaînes)', () => {
    const env = validateEnvironment({ ...base, PORT: '3001', AI_TIMEOUT_MS: '60000', CHAT_HISTORY_MESSAGES: '8' });
    expect([env.PORT, env.AI_TIMEOUT_MS, env.CHAT_HISTORY_MESSAGES]).toEqual([3001, 60000, 8]);
  });

  it('applique les valeurs par défaut', () => {
    expect(validateEnvironment(base)).toMatchObject({ PORT: 3001, AI_SERVICE_URL: 'http://127.0.0.1:8001', CHAT_HISTORY_MESSAGES: 12 });
  });

  it('refuse un secret JWT trop court ou une base absente', () => {
    expect(() => validateEnvironment({ ...base, JWT_SECRET: 'court' })).toThrow(/JWT_SECRET/);
    expect(() => validateEnvironment({ JWT_SECRET: 'x'.repeat(32) })).toThrow(/DATABASE_URL/);
  });
});
