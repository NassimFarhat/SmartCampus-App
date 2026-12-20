import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AppConfig } from '../src/config/app-config';
import { configureApp } from '../src/main';
import { createHmac } from 'node:crypto';
import { WhatsAppGateway } from '../src/modules/whatsapp/domain/whatsapp';
import { FakeWhatsAppGateway, whatsAppPayload } from '../src/testing/fakes';
import { FakeAi, startFakeAi } from './fake-ai';

/**
 * Parcours complet sur une vraie base PostgreSQL (vidée au départ) et un faux service IA :
 * comptes, rôles, formations, conversations (JSON et flux), voix, candidats, FAQ, lacunes, campagnes, tableau de bord.
 */
describe('SmartCampus API (de bout en bout)', () => {
  let app: NestExpressApplication;
  let ai: FakeAi;
  let http: ReturnType<NestExpressApplication['getHttpServer']>;
  let admin: string;
  let amine: string;
  let sarra: string;
  const whatsapp = new FakeWhatsAppGateway();

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const until = async (check: () => Promise<boolean>) => {
    for (let i = 0; i < 50; i++) { if (await check()) return; await new Promise((r) => setTimeout(r, 100)); }
    throw new Error('Délai dépassé');
  };

  beforeAll(async () => {
    // garde-fou : la base est vidée au départ, jamais celle de l'équipe (nom terminé par _test ou _e2e seulement)
    const name = new URL(process.env.DATABASE_URL!).pathname.slice(1);
    if (!/_(test|e2e)$/.test(name)) throw new Error(`Base « ${name} » refusée : les tests de bout en bout vident la base.`);
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await db.end();
    ai = await startFakeAi(18001, 'cle-de-test');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(WhatsAppGateway).useValue(whatsapp).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error'], rawBody: true });
    configureApp(app, app.get(AppConfig));
    await app.init();
    http = app.getHttpServer();
  });

  afterAll(async () => {
    await app?.close();
    await ai?.close();
  });

  it('santé : base et service IA joignables', async () => {
    const res = await request(http).get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', database: { ok: true }, ai: { ok: true, passages: 929 } });
  });

  it('comptes : admin initial, inscription, doublon, mot de passe faible, mauvais mot de passe', async () => {
    admin = (await request(http).post('/api/auth/login').send({ email: 'admin@smartcampus.tn', password: 'Admin123!' }).expect(200)).body.accessToken;
    const reg = await request(http).post('/api/auth/register')
      .send({ email: 'Amine@Exemple.tn', password: 'Secret123', fullName: 'Amine Ben Ali' }).expect(201);
    amine = reg.body.accessToken;
    expect(reg.body.user).toMatchObject({ email: 'amine@exemple.tn', role: 'candidate' });
    expect(reg.body.user.passwordHash).toBeUndefined();
    sarra = (await request(http).post('/api/auth/register').send({ email: 'sarra@exemple.tn', password: 'Secret123', fullName: 'Sarra' }).expect(201)).body.accessToken;
    await request(http).post('/api/auth/register').send({ email: 'amine@exemple.tn', password: 'Secret123', fullName: 'Amine' }).expect(409);
    await request(http).post('/api/auth/register').send({ email: 'z@exemple.tn', password: 'court', fullName: 'Z' }).expect(400);
    await request(http).post('/api/auth/login').send({ email: 'amine@exemple.tn', password: 'Faux12345' }).expect(401);
    await request(http).get('/api/auth/me').set(auth(amine)).expect(200);
  });

  it('rôles : sans jeton 401, candidat sur une route admin 403, champ inconnu 400', async () => {
    await request(http).get('/api/candidates').expect(401);
    await request(http).get('/api/candidates').set(auth(amine)).expect(403);
    await request(http).post('/api/conversations').set(auth(amine)).send({ title: 'x', admin: true }).expect(400);
  });

  it('formations et frais : CRUD admin, contrat public lu par le service IA', async () => {
    const f = await request(http).post('/api/formations').set(auth(admin))
      .send({ school: 'IIT', name: 'Licence Test E2E', level: 'licence', url: 'https://iit.tn/licence-test/' }).expect(201);
    await request(http).post(`/api/formations/${f.body.id}/fees`).set(auth(admin)).send({ label: 'Frais national', amount: 556, period: '9 mois' }).expect(201);
    await request(http).post('/api/formations').set(auth(admin)).send({ school: 'IIT', name: 'licence test e2e', level: 'licence' }).expect(409);
    await request(http).post('/api/formations').set(auth(amine)).send({ school: 'IIT', name: 'Pirate', level: 'licence' }).expect(403);
    const list = await request(http).get('/api/formations').expect(200);
    const row = list.body.find((x: { name: string }) => x.name === 'Licence Test E2E');
    expect(row).toMatchObject({ school: 'IIT', level: 'licence', active: true, url: 'https://iit.tn/licence-test/',
      fees: [expect.objectContaining({ label: 'Frais national', amount: 556, currency: 'DT', period: '9 mois' })] });
  });

  let conversationId: string;

  it('conversation : question → réponse enregistrée avec ses sources ; profil appris', async () => {
    conversationId = (await request(http).post('/api/conversations').set(auth(amine)).send({}).expect(201)).body.id;
    const res = await request(http).post(`/api/conversations/${conversationId}/messages`).set(auth(amine))
      .send({ message: 'J’ai un bac technique, les frais ?' }).expect(201);
    expect(res.body.answer).toMatchObject({ role: 'assistant', meta: { intent: 'frais', sources: [expect.objectContaining({ score: 0.81 })] } });
    expect(res.body.conversation.title).toBe('J’ai un bac technique, les frais ?');
    const chat = JSON.parse(ai.calls.filter((c) => c.path === '/v1/chat').at(-1)!.body);
    expect(chat).toMatchObject({ session_id: conversationId, history: [], profile: { first_name: 'Amine' } });
    await until(async () => (await request(http).get('/api/candidates/me').set(auth(amine))).body.bacSection === 'technique');
    expect((await request(http).get('/api/candidates/me').set(auth(amine))).body).toMatchObject({ school: 'IIT', stage: 'conseil' });
  });

  it('conversation en flux (SSE) : meta, jetons, puis done avec les messages enregistrés', async () => {
    const res = await request(http).post(`/api/conversations/${conversationId}/messages/stream`).set(auth(amine))
      .send({ message: 'Et les dates ?' }).buffer(true).parse((r, cb) => { let t = ''; r.on('data', (c: Buffer) => { t += c; }); r.on('end', () => cb(null, t)); })
      .expect(200).expect('Content-Type', /text\/event-stream/);
    const kinds = [...(res.body as string).matchAll(/^event: (\w+)/gm)].map((m) => m[1]);
    expect(kinds[0]).toBe('meta');
    expect(kinds.at(-1)).toBe('done');
    expect(kinds.filter((k) => k === 'token').length).toBeGreaterThan(2);
    const history = JSON.parse(ai.calls.filter((c) => c.path === '/v1/chat/stream').at(-1)!.body).history;
    expect(history).toHaveLength(2);
    const conv = await request(http).get(`/api/conversations/${conversationId}`).set(auth(amine)).expect(200);
    expect(conv.body.messages).toHaveLength(4);
  });

  it('erreurs : panne du service IA → 503 lisible, rien d’enregistré ; conversation d’un autre → 403', async () => {
    const res = await request(http).post(`/api/conversations/${conversationId}/messages`).set(auth(amine)).send({ message: 'panne' }).expect(503);
    expect(res.body.message).toBe('Le modèle de langage ne répond pas.');
    expect((await request(http).get(`/api/conversations/${conversationId}`).set(auth(amine))).body.messages).toHaveLength(4);
    await request(http).get(`/api/conversations/${conversationId}`).set(auth(sarra)).expect(403);
    await request(http).post(`/api/conversations/${conversationId}/messages/stream`).set(auth(sarra)).send({ message: 'x' }).expect(403);
  });

  it('relais vers un conseiller : la conversation passe en « handoff », la fiche aussi', async () => {
    const res = await request(http).post(`/api/conversations/${conversationId}/messages`).set(auth(amine))
      .send({ message: 'Je veux parler à un conseiller' }).expect(201);
    expect(res.body.conversation.status).toBe('handoff');
    await until(async () => (await request(http).get('/api/candidates/me').set(auth(amine))).body.handoff === true);
  });

  it('message vocal : transcription relayée au service IA', async () => {
    const res = await request(http).post('/api/conversations/transcribe').set(auth(amine))
      .attach('audio', Buffer.from('audio-test'), { filename: 'message.webm', contentType: 'audio/webm' }).expect(200);
    expect(res.body).toEqual({ text: 'chhal el frais', language: 'ar-latn' });
  });

  it('admin : toutes les conversations, questions sans réponse et lacunes regroupées', async () => {
    const sconv = (await request(http).post('/api/conversations').set(auth(sarra)).send({}).expect(201)).body.id;
    await request(http).post(`/api/conversations/${sconv}/messages`).set(auth(sarra)).send({ message: 'Sujet inconnu du site' }).expect(201);
    expect((await request(http).get('/api/conversations').set(auth(admin))).body.total).toBe(2);
    expect((await request(http).get('/api/conversations').set(auth(sarra))).body.total).toBe(1);
    const search = await request(http).get('/api/conversations?search=conseiller').set(auth(admin)).expect(200);
    expect(search.body.items.map((c: { id: string }) => c.id)).toEqual([conversationId]);
    const unanswered = await request(http).get('/api/admin/insights/unanswered').set(auth(admin)).expect(200);
    expect(unanswered.body).toEqual([expect.objectContaining({ question: 'Sujet inconnu du site', conversationId: sconv })]);
    const gaps = await request(http).post('/api/admin/insights/gaps').set(auth(admin)).send({}).expect(200);
    expect(gaps.body).toMatchObject({ questions: 1, clusters: [{ size: 1 }] });
  });

  it('FAQ : créée et recopiée dans le service IA, publique, supprimée des deux côtés', async () => {
    const faq = await request(http).post('/api/faq').set(auth(admin))
      .send({ question: 'Y a-t-il un foyer universitaire ?', answer: 'Voir le service de la vie étudiante.', school: 'IIT' }).expect(201);
    expect(faq.body).toMatchObject({ synced: true, published: true });
    expect((await request(http).get('/api/faq').expect(200)).body).toHaveLength(1);
    expect((await request(http).get('/api/faq/all').set(auth(admin))).body[0].synced).toBe(true);
    await request(http).delete(`/api/faq/${faq.body.id}`).set(auth(admin)).expect(204);
    expect(ai.calls.some((c) => c.method === 'DELETE' && c.path === `/admin/faq/${faq.body.id}`)).toBe(true);
  });

  it('candidats : import, filtre, STOP exclu des campagnes', async () => {
    const imp = await request(http).post('/api/candidates/import').set(auth(admin)).send({ candidates: [
      { firstName: 'Yassine', phone: '+216 20 111 222', school: 'IIT', bacSection: 'mathématiques' },
      { firstName: 'Nour', email: 'nour@exemple.tn', school: 'ISB' },
    ] }).expect(201);
    expect(imp.body).toEqual({ created: 2 });
    const list = await request(http).get('/api/candidates?school=IIT').set(auth(admin)).expect(200);
    expect(list.body.items.map((c: { firstName: string }) => c.firstName).sort()).toEqual(['Amine', 'Yassine']);
    const nour = (await request(http).get('/api/candidates?search=nour').set(auth(admin))).body.items[0];
    await request(http).patch(`/api/candidates/${nour.id}`).set(auth(admin)).send({ optOut: true }).expect(200);
    await request(http).post('/api/campaigns').set(auth(admin))
      .send({ name: 'Relance ISB', channel: 'email', lang: 'fr', phase: 'preinscription', school: 'ISB' }).expect(422); // seule candidate ISB : a répondu STOP
  });

  it('campagne web : rédaction par le service IA, relecture, envoi dans l’espace du candidat', async () => {
    const created = await request(http).post('/api/campaigns').set(auth(admin))
      .send({ name: 'Relance IIT 2027', channel: 'web', lang: 'arabizi', phase: 'preinscription', school: 'IIT' }).expect(201);
    expect(created.body).toMatchObject({ status: 'draft', recipients: 2, counts: { pending: 2 } });
    const id = created.body.id;
    expect((await request(http).post(`/api/campaigns/${id}/generate`).set(auth(admin)).expect(202)).body).toEqual({ queued: 2 });
    await until(async () => (await request(http).get(`/api/campaigns/${id}`).set(auth(admin))).body.status === 'ready');
    const ready = (await request(http).get(`/api/campaigns/${id}`).set(auth(admin))).body;
    expect(ready.counts).toEqual({ generated: 2 });
    const yassine = ready.messages.find((m: { candidate: { firstName: string } }) => m.candidate.firstName === 'Yassine');
    await request(http).patch(`/api/campaigns/${id}/messages/${yassine.id}`).set(auth(admin)).send({ content: 'Texte relu par l’équipe.' }).expect(200);
    const sent = await request(http).post(`/api/campaigns/${id}/send`).set(auth(admin)).expect(200);
    expect(sent.body).toMatchObject({ status: 'sent', counts: { sent: 1, skipped: 1 } }); // Yassine n'a pas de compte
    const mine = await request(http).get('/api/conversations').set(auth(amine)).expect(200);
    expect(mine.body.items.map((c: { title: string; channel: string }) => [c.title, c.channel])).toContainEqual(['Relance IIT 2027', 'campagne']);
  });

  it('administration du service IA relayée : mesures, documents (multipart), protégée', async () => {
    await request(http).get('/api/admin/ai/metrics').set(auth(admin)).expect(200, { requests: 3, errors: 0 });
    await request(http).get('/api/admin/ai/metrics').set(auth(amine)).expect(403);
    const doc = await request(http).post('/api/admin/ai/documents').set(auth(admin))
      .field('school', 'IIT').field('title', 'Règlement').attach('file', Buffer.from('%PDF-1.4 test'), 'reglement.pdf').expect(201);
    expect(doc.body).toMatchObject({ id: 'doc-1', title: 'Règlement' });
    await request(http).post('/api/admin/ai/documents').set(auth(admin)).field('school', 'ENIS')
      .attach('file', Buffer.from('x'), 'a.pdf').expect(400);
  });

  it('tableau de bord : chiffres de tous les modules', async () => {
    const res = await request(http).get('/api/stats').set(auth(admin)).expect(200);
    expect(res.body).toMatchObject({
      users: { admins: 1, candidates: 2 }, candidates: { total: 4, optOut: 1, handoff: 1 },
      conversations: { conversations: 3, answers: 4, abstained: 1, handoffs: 1 },
      faq: { total: 0 }, campaigns: { total: 1, sent: 1 },
    });
    expect(res.body.conversations.perDay).toHaveLength(7);
    expect(res.body.formations.total).toBeGreaterThanOrEqual(1);
  });

  it('utilisateurs : l’admin promeut un compte, ne peut pas se retirer ses propres droits', async () => {
    const users = (await request(http).get('/api/users').set(auth(admin)).expect(200)).body.items;
    const me = users.find((u: { role: string }) => u.role === 'admin');
    await request(http).patch(`/api/users/${me.id}/role`).set(auth(admin)).send({ role: 'candidate' }).expect(403);
  });

  describe('WhatsApp', () => {
    const sign = (body: string) => `sha256=${createHmac('sha256', 'secret-application-test').update(body).digest('hex')}`;
    const post = (payload: unknown, signature?: string) => {
      const body = JSON.stringify(payload);
      return request(http).post('/api/whatsapp/webhook').set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', signature ?? sign(body)).send(body);
    };

    it('vérification de l’abonnement par Meta : bon jeton accepté, mauvais refusé', async () => {
      const ok = await request(http).get('/api/whatsapp/webhook')
        .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'verification-test', 'hub.challenge': '4242' }).expect(200);
      expect(ok.text).toBe('4242');
      await request(http).get('/api/whatsapp/webhook')
        .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'faux', 'hub.challenge': '4242' }).expect(403);
    });

    it('charge non signée ou mal signée : refusée', async () => {
      await post(whatsAppPayload('21650111222', 'wamid.x', 'Aslema'), 'sha256=00').expect(403);
      await request(http).post('/api/whatsapp/webhook').send(whatsAppPayload('21650111222', 'wamid.x', 'Aslema')).expect(403);
    });

    it('message signé : l’assistant répond sur WhatsApp, l’admin voit la conversation avec le candidat', async () => {
      await post(whatsAppPayload('21650111222', 'wamid.e2e1', 'Chhal el frais ?', 'Hela Trabelsi')).expect(200);
      await until(async () => whatsapp.sent.some((m) => m.to === '21650111222' && m.kind === 'text'));
      expect(whatsapp.sent.find((m) => m.to === '21650111222')?.body).toBe('Réponse à : Chhal el frais ?');
      const list = await request(http).get('/api/conversations?search=Hela').set(auth(admin)).expect(200);
      expect(list.body.items[0]).toMatchObject({ channel: 'whatsapp', userId: null, candidateName: 'Hela Trabelsi', candidatePhone: '+21650111222' });
      await request(http).get(`/api/conversations/${list.body.items[0].id}`).set(auth(amine)).expect(403);
    });

    it('campagne WhatsApp : modèle d’abord, la relance part à la première réponse du candidat', async () => {
      const channels = await request(http).get('/api/campaigns/channels').set(auth(admin)).expect(200);
      expect(channels.body).toContainEqual({ channel: 'whatsapp', live: true });
      const yassine = (await request(http).get('/api/candidates?search=Yassine').set(auth(admin))).body.items[0];
      const created = await request(http).post('/api/campaigns').set(auth(admin))
        .send({ name: 'Relance WhatsApp', channel: 'whatsapp', lang: 'fr', phase: 'preinscription', candidateIds: [yassine.id] }).expect(201);
      await request(http).post(`/api/campaigns/${created.body.id}/generate`).set(auth(admin)).expect(202);
      await until(async () => (await request(http).get(`/api/campaigns/${created.body.id}`).set(auth(admin))).body.status === 'ready');
      await request(http).post(`/api/campaigns/${created.body.id}/send`).set(auth(admin)).expect(200);
      expect(whatsapp.sent.filter((m) => m.to === '21620111222')).toEqual([{ to: '21620111222', kind: 'template' }]);
      await post(whatsAppPayload('21620111222', 'wamid.e2e2', 'Oui')).expect(200);
      await until(async () => whatsapp.sent.filter((m) => m.to === '21620111222').length === 2);
      expect(whatsapp.sent.filter((m) => m.to === '21620111222')[1].body).toMatch(/^Bonjour Yassine/);
    });

    it('administration : état, message d’essai', async () => {
      const status = await request(http).get('/api/admin/whatsapp/status').set(auth(admin)).expect(200);
      expect(status.body).toMatchObject({ configured: true, signatureChecked: true, verifyToken: 'verification-test' });
      expect(status.body.events.length).toBeGreaterThan(0);
      await request(http).post('/api/admin/whatsapp/test').set(auth(admin)).send({ to: '+216 23 599 244' }).expect(200);
      expect(whatsapp.sent.at(-1)).toEqual({ to: '21623599244', kind: 'template' });
      await request(http).get('/api/admin/whatsapp/status').set(auth(amine)).expect(403);
    });
  });
});
