import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';

/**
 * Faux service IA pour les tests de bout en bout : mêmes routes et mêmes formes de réponse que SmartCampus-LLM
 * (smartcampus/api), réponses fixes. Il vérifie la clé X-API-Key comme le vrai service.
 */
export interface FakeAi {
  server: Server;
  calls: { method: string; path: string; body: string }[];
  close(): Promise<void>;
}

export function answer(message: string) {
  const abstained = message.includes('inconnu');
  const handoff = message.includes('conseiller');
  return {
    answer: abstained ? 'Je n’ai pas cette information ; l’équipe peut vous répondre.' : `Réponse à : ${message}`,
    language: 'fr', model: 'smartcampus-darja', sources: abstained ? [] : [{ url: 'https://iit.tn/frais', title: 'Frais', score: 0.81 }],
    latency_ms: 42, session_id: null, history_used: 0, school_filter: null, tools: [],
    verification: { checked: 1, unverified: [], regenerated: false, fallback: false }, intent: abstained ? 'autre' : 'frais',
    stage: handoff ? 'decision' : 'conseil', handoff, opt_out: message.trim().toUpperCase() === 'STOP', attachments: [],
    profile: message.includes('technique') ? { bac: 'technique', ecole: 'IIT' } : {}, abstained, cached: false,
    agent: 'frais', route: 'rag', understood: null,
  };
}

export async function startFakeAi(port: number, apiKey: string): Promise<FakeAi> {
  const calls: FakeAi['calls'] = [];
  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString('utf8');
    const path = (req.url ?? '').split('?')[0];
    calls.push({ method: req.method ?? '', path, body: raw });
    const json = (status: number, body?: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(body === undefined ? undefined : JSON.stringify(body));
    };
    if (path !== '/health' && req.headers['x-api-key'] !== apiKey) return json(401, { detail: 'Clé API invalide.' });
    const body = raw && req.headers['content-type']?.includes('json') ? JSON.parse(raw) : {};
    if (req.method === 'GET' && path === '/health') {
      return json(200, { status: 'ok', llm_reachable: true, model: 'smartcampus-darja', retriever: 'hybride', passages: 929,
        stt: true, queue: { waiting: 0, max_waiting: 8 }, formations: 'backend' });
    }
    if (path === '/v1/chat') {
      if (body.message === 'panne') return json(503, { detail: 'Le modèle de langage ne répond pas.' });
      return json(200, answer(body.message));
    }
    if (path === '/v1/chat/stream') {
      const a = answer(body.message);
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(`event: meta\ndata: ${JSON.stringify({ sources: a.sources, intent: a.intent, stage: a.stage })}\n\n`);
      for (const word of a.answer.split(' ')) res.write(`event: token\ndata: ${JSON.stringify({ text: `${word} ` })}\n\n`);
      res.end(`event: done\ndata: ${JSON.stringify(a)}\n\n`);
      return;
    }
    if (path === '/v1/relance') {
      return json(200, { message: `Bonjour ${body.first_name ?? ''} ! Les préinscriptions sont ouvertes. STOP pour ne plus recevoir.`,
        sources: [], verification: { checked: 0, unverified: [], regenerated: false, fallback: false } });
    }
    if (path === '/v1/transcribe') return json(200, { text: raw.includes('audio-test') ? 'chhal el frais' : '', language: 'ar-latn' });
    if (path === '/admin/faq' && req.method === 'POST') return json(200, { url: `faq://${body.id}`, published: body.published });
    if (path.startsWith('/admin/faq/') && req.method === 'DELETE') return json(204);
    if (path === '/admin/gaps') {
      return json(200, { clusters: [{ label: 'inconnu', size: body.questions.length, examples: body.questions.slice(0, 6) }] });
    }
    if (path === '/admin/metrics') return json(200, { requests: 3, errors: 0 });
    if (path === '/admin/documents' && req.method === 'POST') {
      return json(201, { id: 'doc-1', title: raw.includes('name="title"') ? 'Règlement' : 'sans titre', chunks: 2 });
    }
    if (path === '/admin/documents') return json(200, []);
    return json(404, { detail: 'Route inconnue du faux service IA.' });
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return { server, calls, close: () => new Promise((resolve) => server.close(() => resolve())) };
}
