// Enregistre les trois réglages WhatsApp de Meta dans backend/.env : on colle chaque valeur dans cette fenêtre.
// Les valeurs restent sur ce PC ; l'écran n'en montre que le début. Lancé par configurer_whatsapp.bat.
// Avec --verifier : attend que le backend relancé réponde et dit si WhatsApp est bien configuré.
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const readline = require('node:readline');

const root = join(__dirname, '..');
const envFile = join(root, 'backend', '.env');
const urlFile = join(root, 'logs', 'whatsapp-url.txt');

const fields = [
  {
    key: 'WHATSAPP_TOKEN',
    label: 'Jeton d’accès (Access token, commence par EA)',
    valid: (v) => /^EA[A-Za-z0-9]{40,}$/.test(v),
  },
  {
    key: 'WHATSAPP_PHONE_NUMBER_ID',
    label: 'Identifiant du numéro (Phone number ID : des chiffres, pas le numéro +1 555…)',
    valid: (v) => /^\d{8,25}$/.test(v),
  },
  {
    key: 'WHATSAPP_APP_SECRET',
    label: 'Clé secrète de l’application (App secret, 32 caractères)',
    valid: (v) => /^[a-f0-9]{32}$/i.test(v),
  },
];

/** Valeur collée sans espaces, retours à la ligne ni guillemets autour. */
const clean = (raw) => raw.replace(/\s+/g, '').replace(/^["']|["']$/g, '');

/** Début de la valeur seulement, pour vérifier sans l'afficher en entier. */
const mask = (v) => (v ? `${v.slice(0, 4)}… (${v.length} caractères)` : '(vide)');

const read = (key, text) => new RegExp(`^${key}=(.*)$`, 'm').exec(text)?.[1]?.trim() ?? '';

function write(text, key, value) {
  const line = new RegExp(`^${key}=.*$`, 'm');
  return line.test(text) ? text.replace(line, `${key}=${value}`) : `${text.replace(/\n?$/, '\n')}${key}=${value}\n`;
}

function webhookInfo(text) {
  const base = existsSync(urlFile) ? readFileSync(urlFile, 'utf8').trim().replace(/\/+$/, '') : '';
  console.log('');
  console.log('À coller dans Meta (WhatsApp > Configuration > Webhook > Modifier) :');
  console.log(`  Callback URL : ${base ? `${base}/webhook` : '(passerelle non lancée : relancer configurer_whatsapp.bat)'}`);
  console.log(`  Verify token : ${read('WHATSAPP_VERIFY_TOKEN', text) || '(absent : relancer configurer_whatsapp.bat)'}`);
}

async function configure() {
  if (!existsSync(envFile)) {
    console.log('backend\\.env introuvable : lance d’abord demarrer.bat.');
    process.exitCode = 1;
    return;
  }
  let text = readFileSync(envFile, 'utf8');
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (prompt) => {
    process.stdout.write(prompt);
    const { value, done } = await lines.next();
    return done ? '' : value;
  };
  console.log('Colle chaque valeur copiée sur developers.facebook.com puis Entrée (Entrée seule = garder l’actuelle).');
  let changed = 0;
  for (const field of fields) {
    console.log('');
    console.log(`${field.label}`);
    console.log(`  actuelle : ${mask(read(field.key, text))}`);
    for (;;) {
      const value = clean(await ask('  nouvelle : '));
      if (!value) break;
      if (!field.valid(value)) {
        console.log('  Cette valeur ne ressemble pas à celle attendue : recopie-la (ou Entrée pour passer).');
        continue;
      }
      text = write(text, field.key, value);
      changed += 1;
      console.log(`  enregistrée : ${mask(value)}`);
      break;
    }
  }
  rl.close();
  if (changed) writeFileSync(envFile, text);
  console.log('');
  console.log(changed ? `${changed} réglage(s) enregistré(s) dans backend\\.env.` : 'Rien de changé.');
  webhookInfo(text);
}

async function verify() {
  for (let i = 0; i < 20; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:3001/api/health');
      const health = await res.json();
      console.log('');
      console.log(health.whatsapp?.configured
        ? 'Backend relancé : WhatsApp configuré.'
        : 'Backend relancé, mais WhatsApp n’est pas configuré (jeton ou identifiant du numéro vide).');
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  console.log('Le backend ne répond pas : voir logs\\backend.log.');
  process.exitCode = 1;
}

(process.argv.includes('--verifier') ? verify() : configure()).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
