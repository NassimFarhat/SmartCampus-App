import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { School } from '../../formations/domain/formation';
import { FaqData, FaqEntry, FaqRepository } from '../domain/faq';
import { FaqOrmEntity } from './faq.orm-entity';

@Injectable()
export class TypeOrmFaqRepository extends FaqRepository {
  constructor(@InjectRepository(FaqOrmEntity) private readonly repo: Repository<FaqOrmEntity>) { super(); }

  list(filter: { published?: boolean; school?: School }): Promise<FaqEntry[]> {
    const where = { ...(filter.published !== undefined ? { published: filter.published } : {}), ...(filter.school ? { school: filter.school } : {}) };
    return this.repo.find({ where, order: { createdAt: 'ASC' } });
  }

  findById(id: string): Promise<FaqEntry | null> { return this.repo.findOneBy({ id }); }

  create(data: FaqData): Promise<FaqEntry> { return this.repo.save(this.repo.create(data)); }

  async update(id: string, data: Partial<FaqData>): Promise<FaqEntry | null> {
    const found = await this.repo.findOneBy({ id });
    return found ? this.repo.save(this.repo.merge(found, data)) : null;
  }

  /**
   * syncedAt reçoit la date de version de l'entrée, lue dans la base elle-même (pas l'horloge du serveur Node,
   * qui peut différer de celle du conteneur) ; updatedAt est laissé tel quel.
   */
  async markSynced(id: string): Promise<void> {
    await this.repo.createQueryBuilder().update()
      .set({ syncedAt: () => '"updatedAt"', updatedAt: () => '"updatedAt"' }).where('id = :id', { id }).execute();
  }

  async delete(id: string): Promise<boolean> { return ((await this.repo.delete({ id })).affected ?? 0) > 0; }
}
