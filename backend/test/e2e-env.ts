/** Environnement des tests de bout en bout : base de test dédiée et faux service IA local (test/fake-ai.ts). */
process.env.PORT = '3999'; // non utilisé : supertest ouvre son propre port
process.env.FRONTEND_ORIGIN = 'http://127.0.0.1:3000';
process.env.DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'postgresql://smartcampus:smartcampus@127.0.0.1:5432/smartcampus_test';
process.env.JWT_SECRET = 'secret-de-test-assez-long-pour-hs256-0123456789';
process.env.JWT_EXPIRES_IN = '1h';
process.env.ADMIN_EMAIL = 'admin@smartcampus.tn';
process.env.ADMIN_PASSWORD = 'Admin123!';
process.env.AI_SERVICE_URL = 'http://127.0.0.1:18001';
process.env.AI_SERVICE_API_KEY = 'cle-de-test';
process.env.AI_TIMEOUT_MS = '5000';
process.env.CHAT_HISTORY_MESSAGES = '12';
process.env.WHATSAPP_TOKEN = 'jeton-de-test';
process.env.WHATSAPP_PHONE_NUMBER_ID = '123456789';
process.env.WHATSAPP_APP_SECRET = 'secret-application-test';
process.env.WHATSAPP_VERIFY_TOKEN = 'verification-test';
