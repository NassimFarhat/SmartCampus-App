import { EventEmitter2 } from '@nestjs/event-emitter';
import { ServiceUnavailableError } from '../../../common/domain/domain-error';
import { AppConfig } from '../../../config/app-config';
import {
  aiAnswer, FakeAiAssistant, FakeWhatsAppGateway, InMemoryCandidates, InMemoryConversations, whatsAppPayload,
} from '../../../testing/fakes';
import { CandidatesService } from '../../candidates/application/candidates.service';
import { ConversationsService } from '../../conversations/application/conversations.service';
import { WhatsAppGateway } from '../domain/whatsapp';
import { WhatsAppChannel } from './whatsapp.channel';
import { WhatsAppConversations } from './whatsapp-conversations';
import { WhatsAppService } from './whatsapp.service';

const FROM = '21623599244';

function setup() {
  const candidates = new InMemoryCandidates();
  const conversations = new InMemoryConversations();
  const ai = new FakeAiAssistant();
  const gateway = new FakeWhatsAppGateway();
  const config = { chatHistoryMessages: 12, whatsapp: { publicUrlFile: '' } } as unknown as AppConfig;
  const chat = new ConversationsService(conversations, new CandidatesService(candidates), ai, new EventEmitter2(), config);
  const threads = new WhatsAppConversations(candidates, conversations);
  const gw = gateway as unknown as WhatsAppGateway;
  const service = new WhatsAppService(gw, threads, conversations, chat, ai, candidates, config);
  const channel = new WhatsAppChannel(gw, threads, conversations, candidates);
  return { candidates, conversations, ai, gateway, service, channel };
}

describe('WhatsAppService (conversation avec l’assistant sur WhatsApp)', () => {
  it('un message reçu : fiche créée, réponse de l’assistant renvoyée sur WhatsApp, échange enregistré', async () => {
    const { service, gateway, candidates, conversations, ai } = setup();
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Chhal el frais mta3 el cycle ingénieur ?'));
    expect(candidates.rows).toEqual([expect.objectContaining({ firstName: 'Amine', lastName: 'Ben Ali', phone: '+21623599244' })]);
    expect(conversations.conversations).toEqual([expect.objectContaining({ channel: 'whatsapp', userId: null })]);
    expect(conversations.messagesList.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(gateway.sent).toEqual([{ to: FROM, kind: 'text', body: aiAnswer().answer }]);
    expect(gateway.read).toEqual(['wamid.1']);
    expect(ai.requests[0]).toMatchObject({ message: 'Chhal el frais mta3 el cycle ingénieur ?', profile: { first_name: 'Amine' } });
  });

  it('retrouve la fiche existante par le numéro, quelle que soit son écriture', async () => {
    const { service, candidates } = setup();
    await candidates.create({ firstName: 'Nassim', phone: '23 599 244' });
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Aslema'));
    expect(candidates.rows).toHaveLength(1);
  });

  it('un webhook renvoyé par Meta (même identifiant) n’est traité qu’une fois', async () => {
    const { service, gateway } = setup();
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Aslema'));
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Aslema'));
    expect(gateway.sent).toHaveLength(1);
  });

  it('garde l’historique : le deuxième message envoie le premier échange au service IA', async () => {
    const { service, ai } = setup();
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Aslema'));
    await service.receive(whatsAppPayload(FROM, 'wamid.2', 'w el ISB ?'));
    expect(ai.requests[1].history).toHaveLength(2);
  });

  it('message vocal : transcrit puis traité comme un message écrit', async () => {
    const { service, conversations, gateway } = setup();
    await service.receive(whatsAppPayload(FROM, 'wamid.1', null));
    expect(conversations.messagesList[0]).toMatchObject({ role: 'user', content: 'chhal el frais', meta: { voice: true } });
    expect(gateway.sent).toHaveLength(1);
  });

  it('service IA arrêté : un message d’excuse part, rien n’est enregistré', async () => {
    const { service, ai, gateway, conversations } = setup();
    ai.next = new ServiceUnavailableError('Le service IA ne répond pas.');
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Aslema'));
    expect(gateway.sent[0].body).toMatch(/indisponible/);
    expect(conversations.messagesList).toHaveLength(0);
  });

  it('réponse non remise par Meta : notée sur le message de l’assistant', async () => {
    const { service, gateway, conversations } = setup();
    gateway.failText = new Error('Jeton WhatsApp expiré');
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Aslema'));
    expect(conversations.messagesList[1].meta.waError).toBe('Jeton WhatsApp expiré');
  });
});

describe('WhatsAppChannel (relances des campagnes)', () => {
  const recipient = (id: string) => ({ id, userId: null, firstName: 'Amine', lastName: null, email: null, phone: '+216 23 599 244', optOut: false });

  it('premier contact : le modèle approuvé part, la relance attend la réponse puis part à ce moment-là', async () => {
    const { service, channel, candidates, gateway, conversations } = setup();
    const c = await candidates.create({ firstName: 'Amine', phone: '+216 23 599 244' });
    const out = await channel.deliver(recipient(c.id), 'Mabrouk el bac Amine !', { campaignId: 'camp-1', campaignName: 'Relance' });
    expect(out.status).toBe('sent');
    expect(gateway.sent).toEqual([{ to: FROM, kind: 'template' }]);
    expect(conversations.messagesList[0].meta).toMatchObject({ campaignId: 'camp-1', waPending: true });

    await service.receive(whatsAppPayload(FROM, 'wamid.9', 'Hello'));
    expect(gateway.sent[1]).toEqual({ to: FROM, kind: 'text', body: 'Mabrouk el bac Amine !' });
    expect(conversations.messagesList.find((m) => m.meta.campaignId)?.meta.waPending).toBe(false);
  });

  it('le candidat a écrit dans les 24 h : la relance part directement en texte', async () => {
    const { service, channel, candidates, gateway } = setup();
    await service.receive(whatsAppPayload(FROM, 'wamid.1', 'Aslema'));
    gateway.sent = [];
    await channel.deliver(recipient(candidates.rows[0].id), 'Relance', { campaignId: 'camp-2', campaignName: 'Relance' });
    expect(gateway.sent).toEqual([{ to: FROM, kind: 'text', body: 'Relance' }]);
  });

  it('WhatsApp pas configuré : envoi simulé ; pas de numéro : candidat injoignable', async () => {
    const { channel, gateway, candidates } = setup();
    gateway.configured = false;
    const c = await candidates.create({ firstName: 'Amine', phone: '+216 23 599 244' });
    expect(channel.live).toBe(false);
    await expect(channel.deliver(recipient(c.id), 'x', { campaignId: 'c', campaignName: 'n' })).resolves.toMatchObject({ status: 'simulated' });
    expect(channel.unreachable({ ...recipient(c.id), phone: null })).toMatch(/numéro/);
  });
});
