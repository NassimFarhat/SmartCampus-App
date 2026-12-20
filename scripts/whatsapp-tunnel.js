// Passerelle WhatsApp : seule la route du webhook est joignable depuis internet.
//   internet ──HTTPS──► tunnel Cloudflare (cloudflared) ──► cette passerelle (127.0.0.1:3005) ──► backend /api/whatsapp/webhook
// Toute autre adresse reçoit 404 : l'API, l'administration et le service IA restent inaccessibles de l'extérieur.
// L'adresse publique (https://….trycloudflare.com, nouvelle à chaque lancement) est écrite dans logs/whatsapp-url.txt,
// que l'écran « WhatsApp » de l'administration affiche. Lancé dans son conteneur (docker-compose.yml, service whatsapp).
const http = require('node:http');
const { spawn } = require('node:child_process');
const { existsSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const ROOT = join(__dirname, '..');
const PORT = 3005;
const BACKEND = { host: process.env.BACKEND_HOST || '127.0.0.1', port: Number(process.env.BACKEND_PORT || 3001), path: '/api/whatsapp/webhook' };
const MAX_BODY = 1024 * 1024;
const URL_FILE = join(ROOT, 'logs', 'whatsapp-url.txt');
const PID_FILE = join(ROOT, 'logs', 'cloudflared.pid');
const CLOUDFLARED = process.env.CLOUDFLARED || join(ROOT, 'tools', 'cloudflared.exe'); // conteneur : /usr/local/bin/cloudflared

const server = http.createServer((req, res) => {
  const [path, query = ''] = (req.url ?? '').split('?');
  if (path !== '/webhook' || !['GET', 'POST'].includes(req.method ?? '')) {
    res.writeHead(404).end();
    return;
  }
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size > MAX_BODY) req.destroy();
    else chunks.push(c);
  });
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const headers = { 'content-type': req.headers['content-type'] ?? 'application/json', 'content-length': body.length };
    if (req.headers['x-hub-signature-256']) headers['x-hub-signature-256'] = req.headers['x-hub-signature-256'];
    const forward = http.request({ ...BACKEND, path: `${BACKEND.path}${query ? `?${query}` : ''}`, method: req.method, headers }, (answer) => {
      res.writeHead(answer.statusCode ?? 502, { 'content-type': answer.headers['content-type'] ?? 'text/plain' });
      answer.pipe(res);
    });
    forward.on('error', () => res.writeHead(502).end('Backend arrêté.'));
    forward.end(body);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Passerelle WhatsApp : http://127.0.0.1:${PORT}/webhook -> backend`);
  writeFileSync(URL_FILE, '');
  if (!existsSync(CLOUDFLARED)) {
    console.log('tools\\cloudflared.exe absent : lancer installer_whatsapp.bat. Pas d’adresse publique.');
    return;
  }
  const tunnel = spawn(CLOUDFLARED, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`], { windowsHide: true });
  writeFileSync(PID_FILE, String(tunnel.pid ?? ''));
  const watch = (data) => {
    const text = data.toString();
    process.stdout.write(text);
    const found = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (found) {
      writeFileSync(URL_FILE, found[0]);
      console.log(`\nAdresse publique : ${found[0]}/webhook  (à recopier dans Meta, WhatsApp > Configuration)`);
    }
  };
  tunnel.stdout.on('data', watch);
  tunnel.stderr.on('data', watch);
  tunnel.on('exit', (code) => {
    writeFileSync(URL_FILE, '');
    console.log(`cloudflared arrêté (code ${code}).`);
    process.exit(1);
  });
  const stop = () => { tunnel.kill(); writeFileSync(URL_FILE, ''); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
});
