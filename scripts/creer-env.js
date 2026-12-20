// Crée les fichiers de configuration locaux s'ils n'existent pas (secrets tirés au hasard, jamais écrasés).
// Lancé par demarrer.bat et configurer_whatsapp.bat ; les fichiers créés restent sur ce PC.
const { randomBytes } = require('node:crypto');
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const backendEnv = join(root, 'backend', '.env');
const frontendEnv = join(root, 'frontend', '.env.local');

if (!existsSync(backendEnv)) {
  writeFileSync(backendEnv, [
    '# Configuration locale du backend (créée par demarrer.bat). Ne pas partager : contient des secrets.',
    'PORT=3001',
    'FRONTEND_ORIGIN=http://127.0.0.1:3000,http://localhost:3000',
    '# PostgreSQL de SmartCampus-LLM (Docker, port 5433 sur ce PC : un PostgreSQL natif occupe 5432)',
    'DATABASE_URL=postgresql://smartcampus:smartcampus@127.0.0.1:5433/smartcampus',
    `JWT_SECRET=${randomBytes(48).toString('hex')}`,
    'JWT_EXPIRES_IN=8h',
    '# Compte d’administration créé au premier démarrage s’il n’y en a aucun (mot de passe à changer)',
    'ADMIN_EMAIL=admin@smartcampus.tn',
    'ADMIN_PASSWORD=Admin123!',
    '# Service IA (SmartCampus-LLM) : même clé que SERVICE_API_KEY du service (docker-compose.yml la lui passe)',
    'AI_SERVICE_URL=http://127.0.0.1:8001',
    `AI_SERVICE_API_KEY=${randomBytes(24).toString('hex')}`,
    'AI_TIMEOUT_MS=120000',
    'CHAT_HISTORY_MESSAGES=12',
    '',
  ].join('\n'));
  console.log('backend/.env créé.');
} else {
  console.log('backend/.env déjà présent : gardé.');
}

// Réglages WhatsApp ajoutés à un .env existant s'ils manquent (rien n'est écrasé)
const whatsapp = [
  ['WHATSAPP_TOKEN', ''],
  ['WHATSAPP_PHONE_NUMBER_ID', ''],
  ['WHATSAPP_APP_SECRET', ''],
  ['WHATSAPP_VERIFY_TOKEN', randomBytes(16).toString('hex')],
  ['WHATSAPP_TEMPLATE', 'hello_world'],
  ['WHATSAPP_TEMPLATE_LANG', 'en_US'],
  ['WHATSAPP_PUBLIC_URL_FILE', '../logs/whatsapp-url.txt'],
];
const current = readFileSync(backendEnv, 'utf8');
const missing = whatsapp.filter(([key]) => !new RegExp(`^${key}=`, 'm').test(current));
if (missing.length) {
  appendFileSync(backendEnv, [
    current.endsWith('\n') ? '' : '\n',
    '# WhatsApp Cloud API (Meta) : jeton, identifiant du numéro et secret de l’application à recopier depuis',
    '# developers.facebook.com (WhatsApp > Configuration de l’API ; Paramètres > Général > Clé secrète). Vide = envoi simulé.',
    ...missing.map(([key, value]) => `${key}=${value}`),
    '',
  ].join('\n'));
  console.log(`backend/.env : ${missing.length} réglage(s) WhatsApp ajouté(s).`);
}

if (!existsSync(frontendEnv)) {
  writeFileSync(frontendEnv, '# Backend NestJS vers lequel Next.js relaie /api/...\nBACKEND_URL=http://127.0.0.1:3001\n');
  console.log('frontend/.env.local créé.');
}
