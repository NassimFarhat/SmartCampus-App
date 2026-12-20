import { randomUUID } from 'node:crypto';
import { ServiceUnavailableError } from '../../../common/domain/domain-error';
import { AiAdministration } from '../../ai/domain/ai.ports';
import { AiFaqEntry } from '../../ai/domain/ai.types';
import { FaqData, FaqEntry, FaqRepository } from '../domain/faq';
import { FaqService } from './faq.service';

class InMemoryFaq extends FaqRepository {
  rows: FaqEntry[] = [];
  async list() { return this.rows; }
  async findById(id: string) { return this.rows.find((r) => r.id === id) ?? null; }
  async create(data: FaqData) {
    const now = new Date();
    const row = { id: randomUUID(), syncedAt: null, createdAt: now, updatedAt: now, ...data };
    this.rows.push(row);
    return row;
  }
  async update(id: string, data: Partial<FaqData>) {
    const row = this.rows.find((r) => r.id === id);
    if (row) Object.assign(row, data, { updatedAt: new Date(row.updatedAt.getTime() + 1000) });
    return row ?? null;
  }
  async markSynced(id: string) { const row = this.rows.find((r) => r.id === id)!; row.syncedAt = row.updatedAt; }
  async delete(id: string) { this.rows = this.rows.filter((r) => r.id !== id); return true; }
}

class FakeAdmin {
  upserts: AiFaqEntry[] = [];
  deletes: string[] = [];
  down = false;
  deleteStatus = 0;
  async upsertFaq(entry: AiFaqEntry) {
    if (this.down) throw new ServiceUnavailableError('Le service IA ne répond pas.');
    this.upserts.push(entry);
  }
  async deleteFaq(id: string) {
    if (this.deleteStatus) throw new ServiceUnavailableError('…', this.deleteStatus);
    this.deletes.push(id);
  }
}

function setup() {
  const repo = new InMemoryFaq();
  const ai = new FakeAdmin();
  return { repo, ai, service: new FaqService(repo, ai as unknown as AiAdministration) };
}

const entry: FaqData = { question: 'Y a-t-il un foyer ?', answer: 'Voir la fiche officielle de l’école.', school: null, published: true };

describe('FaqService', () => {
  it('recopie chaque question dans le service IA', async () => {
    const { service, ai } = setup();
    const out = await service.create(entry);
    expect(out.synced).toBe(true);
    expect(ai.upserts).toEqual([{ id: out.id, ...entry }]);
  });

  it('service IA arrêté : la question est gardée, marquée non synchronisée, puis recopiée par « Synchroniser »', async () => {
    const { service, ai } = setup();
    ai.down = true;
    expect((await service.create(entry)).synced).toBe(false);
    expect(await service.syncAll()).toEqual({ synced: 0, failed: 1 });
    ai.down = false;
    expect(await service.syncAll()).toEqual({ synced: 1, failed: 0 });
    expect(await service.syncAll()).toEqual({ synced: 0, failed: 0 });
  });

  it('une modification refait la copie', async () => {
    const { service, ai } = setup();
    const out = await service.create(entry);
    await service.update(out.id, { published: false });
    expect(ai.upserts.at(-1)).toMatchObject({ id: out.id, published: false });
  });

  it('suppression : retirée du service IA d’abord ; une entrée qu’il ne connaît pas (404) est quand même supprimée', async () => {
    const { service, ai, repo } = setup();
    const a = await service.create(entry);
    await service.remove(a.id);
    expect(ai.deletes).toEqual([a.id]);
    const b = await service.create(entry);
    ai.deleteStatus = 404;
    await service.remove(b.id);
    expect(repo.rows).toHaveLength(0);
  });

  it('service IA arrêté : la suppression est refusée (la question ne doit plus être servie)', async () => {
    const { service, ai, repo } = setup();
    const a = await service.create(entry);
    ai.deleteStatus = 503;
    await expect(service.remove(a.id)).rejects.toBeInstanceOf(ServiceUnavailableError);
    expect(repo.rows).toHaveLength(1);
  });
});
