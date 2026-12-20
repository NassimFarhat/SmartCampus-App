import { randomUUID } from 'node:crypto';
import { ConflictError, InvalidInputError } from '../../../common/domain/domain-error';
import { Page, PageQuery, pageOf } from '../../../common/domain/page';
import { FakeAiAssistant, InMemoryCandidates, InMemoryConversations } from '../../../testing/fakes';
import { School } from '../../formations/domain/formation';
import {
  Campaign, CampaignData, CampaignMessage, CampaignRepository, CampaignStatus, CampaignSummary, MessagePatch, MessageStatus,
} from '../domain/campaign';
import { SimulatedChannel } from '../infrastructure/channels/simulated.channel';
import { WebChannel } from '../infrastructure/channels/web.channel';
import { CampaignsService, fillMessage } from './campaigns.service';

class InMemoryCampaigns extends CampaignRepository {
  campaigns: Campaign[] = [];
  messagesList: CampaignMessage[] = [];
  constructor(private readonly candidates: InMemoryCandidates) { super(); }

  async create(data: CampaignData, ids: string[]) {
    const c: Campaign = { id: randomUUID(), status: 'draft', createdAt: new Date(), updatedAt: new Date(), ...data };
    this.campaigns.push(c);
    ids.forEach((candidateId) => this.messagesList.push({
      id: randomUUID(), campaignId: c.id, candidateId, content: null, status: 'pending', error: null, sentAt: null, createdAt: new Date(),
    }));
    return c;
  }
  async list(page: PageQuery): Promise<Page<CampaignSummary>> {
    return pageOf(await Promise.all(this.campaigns.map((c) => this.findById(c.id) as Promise<CampaignSummary>)), this.campaigns.length, page);
  }
  async findById(id: string): Promise<CampaignSummary | null> {
    const c = this.campaigns.find((x) => x.id === id);
    if (!c) return null;
    const mine = this.messagesList.filter((m) => m.campaignId === id);
    const counts: Partial<Record<MessageStatus, number>> = {};
    mine.forEach((m) => { counts[m.status] = (counts[m.status] ?? 0) + 1; });
    return { ...c, counts, recipients: mine.length };
  }
  async setStatus(id: string, status: CampaignStatus) { this.campaigns.find((c) => c.id === id)!.status = status; }
  async messages(campaignId: string, statuses?: MessageStatus[]) {
    return Promise.all(this.messagesList.filter((m) => m.campaignId === campaignId && (!statuses || statuses.includes(m.status)))
      .map((m) => this.withCandidate(m)));
  }
  async findMessage(campaignId: string, id: string) {
    const m = this.messagesList.find((x) => x.id === id && x.campaignId === campaignId);
    return m ? this.withCandidate(m) : null;
  }
  async updateMessage(id: string, patch: MessagePatch) { Object.assign(this.messagesList.find((m) => m.id === id)!, patch); }
  async delete(id: string) { this.campaigns = this.campaigns.filter((c) => c.id !== id); return true; }
  async count() { return { total: this.campaigns.length, sent: 0 }; }
  private async withCandidate(m: CampaignMessage): Promise<CampaignMessage> {
    const c = (await this.candidates.findById(m.candidateId))!;
    return { ...m, candidate: { id: c.id, userId: c.userId, firstName: c.firstName, lastName: c.lastName, email: c.email, phone: c.phone, optOut: c.optOut } };
  }
}

async function setup() {
  const candidates = new InMemoryCandidates();
  const conversations = new InMemoryConversations();
  const ai = new FakeAiAssistant();
  const repo = new InMemoryCampaigns(candidates);
  const channels = [new WebChannel(conversations), new SimulatedChannel('sms', 'phone'), new SimulatedChannel('email', 'email')];
  const service = new CampaignsService(repo, candidates, ai, channels);
  const amine = await candidates.create({ firstName: 'Amine', userId: 'u-1', phone: '+216 20 000 000', school: School.IIT });
  const sarra = await candidates.create({ firstName: 'Sarra', school: School.IIT });                   // ni compte ni contact
  const yassine = await candidates.create({ firstName: 'Yassine', optOut: true, school: School.IIT }); // a répondu STOP
  return { service, repo, ai, candidates, conversations, amine, sarra, yassine };
}

const data: CampaignData = { name: 'Relance bac', channel: 'web', lang: 'arabizi', phase: 'preinscription' };

describe('CampaignsService', () => {
  it('n’ajoute jamais un candidat qui a répondu STOP', async () => {
    const { service, yassine } = await setup();
    const campaign = await service.create(data, { school: School.IIT });
    expect(campaign.recipients).toBe(2);
    await expect(service.create(data, { ids: [yassine.id] })).rejects.toBeInstanceOf(InvalidInputError);
  });

  it('fait rédiger chaque message par le service IA, un à la fois ; un échec reste à refaire', async () => {
    const { service, ai } = await setup();
    ai.relanceFailsFor.add('Sarra');
    const campaign = await service.create(data, { school: School.IIT });
    expect(await service.startGeneration(campaign.id)).toEqual({ queued: 2 });
    await expect(service.startGeneration(campaign.id)).rejects.toBeInstanceOf(ConflictError);
    await service.idle(campaign.id);
    const after = await service.get(campaign.id);
    expect(after.status).toBe('ready');
    expect(after.counts).toEqual({ generated: 1, failed: 1 });
    expect(ai.relances[0]).toMatchObject({ first_name: 'Amine', school: 'IIT', lang: 'arabizi', channel: 'web', phase: 'preinscription' });
    ai.relanceFailsFor.clear();
    expect(await service.startGeneration(campaign.id)).toEqual({ queued: 1 });
    await service.idle(campaign.id);
    expect((await service.get(campaign.id)).counts).toEqual({ generated: 2 });
  });

  it('canal web : ouvre une conversation chez le candidat ; sans compte, le message est écarté', async () => {
    const { service, conversations, amine } = await setup();
    const campaign = await service.create(data, { school: School.IIT });
    await service.startGeneration(campaign.id);
    await service.idle(campaign.id);
    const sent = await service.send(campaign.id);
    expect(sent.status).toBe('sent');
    expect(sent.counts).toEqual({ sent: 1, skipped: 1 });
    expect(conversations.conversations).toEqual([expect.objectContaining({ userId: 'u-1', candidateId: amine.id, channel: 'campagne' })]);
    expect(conversations.messagesList[0]).toMatchObject({ role: 'assistant', meta: { campaignId: campaign.id } });
  });

  it('un STOP reçu entre la rédaction et l’envoi est respecté ; un canal sans fournisseur est « simulé »', async () => {
    const { service, candidates, amine, sarra } = await setup();
    await candidates.update(sarra.id, { phone: '+216 50 000 000' });
    const campaign = await service.create({ ...data, channel: 'sms' }, { ids: [amine.id, sarra.id] });
    await service.startGeneration(campaign.id);
    await service.idle(campaign.id);
    await candidates.update(amine.id, { optOut: true });
    const sent = await service.send(campaign.id);
    expect(sent.counts).toEqual({ skipped: 1, simulated: 1 });
  });

  it('l’admin peut corriger un message rédigé, pas un message déjà envoyé', async () => {
    const { service, amine } = await setup();
    const campaign = await service.create(data, { ids: [amine.id] });
    await service.startGeneration(campaign.id);
    await service.idle(campaign.id);
    const [message] = (await service.get(campaign.id)).messages;
    await expect(service.editMessage(campaign.id, message.id, 'Texte relu par l’équipe.')).resolves.toMatchObject({ content: 'Texte relu par l’équipe.' });
    await service.send(campaign.id);
    await expect(service.editMessage(campaign.id, message.id, 'trop tard')).rejects.toBeInstanceOf(ConflictError);
  });
  it('diffuse à une liste collée : fiches retrouvées par numéro ou créées, numéros illisibles signalés, STOP exclu', async () => {
    const { service, repo, candidates, yassine } = await setup();
    await candidates.update(yassine.id, { phone: '23 111 222' });
    const campaign = await service.createForList({ ...data, channel: 'sms' }, [
      { name: 'Amine Trabelsi', phone: '0021620000000' },   // déjà en base (même clé que +216 20 000 000)
      { name: 'Nour Ben Ali', phone: '+216 55 123 456' },   // nouvelle fiche
      { name: 'Yassine', phone: '23111222' },               // a répondu STOP : jamais ajouté
      { name: 'Erreur', phone: 'abc' },
    ], 'Bonjour {prenom}, les pré-inscriptions sont ouvertes.');
    expect(campaign.imported).toEqual({ created: 1, existing: 2, invalid: ['abc'] });
    expect(campaign.recipients).toBe(2);
    expect(campaign.status).toBe('ready');
    const texts = (await repo.messages(campaign.id)).map((m) => m.content).sort();
    expect(texts).toEqual(['Bonjour Amine, les pré-inscriptions sont ouvertes.', 'Bonjour Nour, les pré-inscriptions sont ouvertes.']);
    await expect(service.createForList(data, [{ name: 'X', phone: '12' }])).rejects.toBeInstanceOf(InvalidInputError);
    expect(fillMessage('Salut {Prénom} ({nom})', 'Nour', 'Ben Ali')).toBe('Salut Nour (Nour Ben Ali)');
  });
});
