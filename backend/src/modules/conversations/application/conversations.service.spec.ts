import { EventEmitter2 } from '@nestjs/event-emitter';
import { ForbiddenError, InvalidInputError, ServiceUnavailableError } from '../../../common/domain/domain-error';
import { ConversationAnsweredEvent } from '../../../common/domain/events';
import { AuthUser, Role } from '../../../common/domain/role';
import { AppConfig } from '../../../config/app-config';
import { aiAnswer, FakeAiAssistant, InMemoryCandidates, InMemoryConversations } from '../../../testing/fakes';
import { CandidatesService } from '../../candidates/application/candidates.service';
import { ConversationsService } from './conversations.service';

const candidate: AuthUser = { id: 'u-1', email: 'amine@exemple.tn', role: Role.Candidate, fullName: 'Amine Ben Ali' };
const other: AuthUser = { id: 'u-2', email: 'sarra@exemple.tn', role: Role.Candidate, fullName: 'Sarra' };
const admin: AuthUser = { id: 'u-0', email: 'admin@smartcampus.tn', role: Role.Admin, fullName: 'Admin' };

function setup(historySize = 12) {
  const repo = new InMemoryConversations();
  const candidates = new InMemoryCandidates();
  const ai = new FakeAiAssistant();
  const events = new EventEmitter2();
  const emitted: ConversationAnsweredEvent[] = [];
  events.on(ConversationAnsweredEvent.NAME, (e: ConversationAnsweredEvent) => emitted.push(e));
  const config = { chatHistoryMessages: historySize } as AppConfig;
  const service = new ConversationsService(repo, new CandidatesService(candidates), ai, events, config);
  return { service, repo, candidates, ai, emitted };
}

describe('ConversationsService', () => {
  it('enregistre la question et la réponse ensemble, avec les métadonnées de la réponse', async () => {
    const { service, repo } = setup();
    const conv = await service.start(candidate);
    const out = await service.ask(candidate, conv.id, '  Chhal el frais ?  ');
    expect(repo.messagesList.map((m) => [m.role, m.content])).toEqual([
      ['user', 'Chhal el frais ?'], ['assistant', aiAnswer().answer],
    ]);
    expect(out.answer.meta).toMatchObject({ question: 'Chhal el frais ?', intent: 'frais', agent: 'frais', latencyMs: 1700 });
    expect(out.conversation.title).toBe('Chhal el frais ?');
  });

  it('envoie l’historique récent et le profil connu du candidat au service IA', async () => {
    const { service, ai, candidates } = setup(2);
    const conv = await service.start(candidate);
    await candidates.update(conv.candidateId!, { bacSection: 'technique' });
    await service.ask(candidate, conv.id, 'première');
    await service.ask(candidate, conv.id, 'deuxième');
    const last = ai.requests.at(-1)!;
    expect(last.history).toEqual([{ role: 'user', content: 'première' }, { role: 'assistant', content: aiAnswer().answer }]);
    expect(last.profile).toMatchObject({ first_name: 'Amine', bac_section: 'technique' });
    expect(last.session_id).toBe(conv.id);
  });

  it('une panne du service IA ne laisse aucune question orpheline', async () => {
    const { service, repo, ai } = setup();
    const conv = await service.start(candidate);
    ai.next = new ServiceUnavailableError('Le service IA ne répond pas.');
    await expect(service.ask(candidate, conv.id, 'bonjour')).rejects.toBeInstanceOf(ServiceUnavailableError);
    expect(repo.messagesList).toHaveLength(0);
  });

  it('passe la conversation en « relais » et publie ce que la réponse a appris du candidat', async () => {
    const { service, ai, emitted } = setup();
    const conv = await service.start(candidate);
    ai.next = aiAnswer({ handoff: true, stage: 'decision', profile: { bac: 'technique' } });
    const out = await service.ask(candidate, conv.id, 'je veux parler à quelqu’un');
    expect(out.conversation.status).toBe('handoff');
    expect(emitted).toEqual([expect.objectContaining({ candidateId: conv.candidateId, stage: 'decision', handoff: true })]);
  });

  it('relaie les jetons puis enregistre la version contrôlée à la fin du flux', async () => {
    const { service, repo } = setup();
    const conv = await service.start(candidate);
    const events = [];
    for await (const e of service.askStream(candidate, conv.id, 'frais ?')) events.push(e);
    expect(events.map((e) => e.type)).toEqual(['meta', 'token', 'token', 'done']);
    expect(repo.messagesList).toHaveLength(2);
  });

  it('refuse un message vide, trop long, ou dans une conversation fermée', async () => {
    const { service } = setup();
    const conv = await service.start(candidate);
    await expect(service.ask(candidate, conv.id, '   ')).rejects.toBeInstanceOf(InvalidInputError);
    await expect(service.ask(candidate, conv.id, 'x'.repeat(1001))).rejects.toBeInstanceOf(InvalidInputError);
    await service.setStatus(candidate, conv.id, 'closed');
    await expect(service.ask(candidate, conv.id, 'encore')).rejects.toBeInstanceOf(InvalidInputError);
  });

  it('un candidat ne lit ni n’écrit dans la conversation d’un autre ; l’admin lit tout', async () => {
    const { service } = setup();
    const conv = await service.start(candidate);
    await expect(service.get(other, conv.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(service.ask(other, conv.id, 'salut')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(service.get(admin, conv.id)).resolves.toMatchObject({ conversation: { id: conv.id } });
    expect((await service.list(other, {}, { page: 1, size: 20 })).total).toBe(0);
  });
});
