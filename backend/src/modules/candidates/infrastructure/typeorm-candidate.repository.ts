import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Page, PageQuery, pageOf } from '../../../common/domain/page';
import { Candidate, CandidateData, CandidateFilter, CandidateRepository } from '../domain/candidate';
import { normalizePhone } from '../domain/phone';
import { CandidateOrmEntity } from './candidate.orm-entity';

@Injectable()
export class TypeOrmCandidateRepository extends CandidateRepository {
  constructor(@InjectRepository(CandidateOrmEntity) private readonly repo: Repository<CandidateOrmEntity>) { super(); }

  async list(filter: CandidateFilter, page: PageQuery): Promise<Page<Candidate>> {
    const [items, total] = await this.filtered(filter).orderBy('c.updatedAt', 'DESC')
      .skip((page.page - 1) * page.size).take(page.size).getManyAndCount();
    return pageOf(items, total, page);
  }

  listAll(filter: CandidateFilter): Promise<Candidate[]> {
    return this.filtered(filter).orderBy('c.createdAt', 'ASC').getMany();
  }

  findById(id: string): Promise<Candidate | null> { return this.repo.findOneBy({ id }); }

  findByUserId(userId: string): Promise<Candidate | null> { return this.repo.findOneBy({ userId }); }

  async findByPhone(phone: string): Promise<Candidate | null> {
    const phoneKey = normalizePhone(phone);
    if (!phoneKey) return null;
    return this.repo.findOne({ where: { phoneKey }, order: { updatedAt: 'DESC' } });
  }

  async create(data: Partial<CandidateData> & Pick<CandidateData, 'firstName'>): Promise<Candidate> {
    const saved = await this.repo.save(this.repo.create({ ...data, phoneKey: normalizePhone(data.phone) }));
    return strip(saved);
  }

  async update(id: string, data: Partial<CandidateData>): Promise<Candidate | null> {
    const found = await this.repo.findOneBy({ id });
    if (!found) return null;
    const changes = 'phone' in data ? { ...data, phoneKey: normalizePhone(data.phone) } : data;
    return strip(await this.repo.save(this.repo.merge(found, changes)));
  }

  async delete(id: string): Promise<boolean> { return ((await this.repo.delete({ id })).affected ?? 0) > 0; }

  async stats() {
    const [total, optOut, handoff, rows] = await Promise.all([
      this.repo.count(), this.repo.countBy({ optOut: true }), this.repo.countBy({ handoff: true }),
      this.repo.createQueryBuilder('c').select('c.stage', 'stage').addSelect('COUNT(*)::int', 'n').groupBy('c.stage')
        .getRawMany<{ stage: string; n: number }>(),
    ]);
    return { total, optOut, handoff, byStage: Object.fromEntries(rows.map((r) => [r.stage, r.n])) };
  }

  private filtered(filter: CandidateFilter): SelectQueryBuilder<CandidateOrmEntity> {
    const q = this.repo.createQueryBuilder('c');
    if (filter.search) {
      q.andWhere('(c.firstName ILIKE :s OR c.lastName ILIKE :s OR c.email ILIKE :s OR c.phone ILIKE :s)', { s: `%${filter.search}%` });
    }
    if (filter.ids) q.andWhere(filter.ids.length ? 'c.id IN (:...ids)' : '1 = 0', { ids: filter.ids });
    if (filter.school) q.andWhere('c.school = :school', { school: filter.school });
    if (filter.stage) q.andWhere('c.stage = :stage', { stage: filter.stage });
    if (filter.optOut !== undefined) q.andWhere('c.optOut = :optOut', { optOut: filter.optOut });
    if (filter.handoff !== undefined) q.andWhere('c.handoff = :handoff', { handoff: filter.handoff });
    return q;
  }
}

function strip({ phoneKey: _phoneKey, ...candidate }: CandidateOrmEntity): Candidate {
  return candidate;
}
