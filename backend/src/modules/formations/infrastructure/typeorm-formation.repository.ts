import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Fee, FeeData, Formation, FormationData, FormationFilter, FormationRepository, School } from '../domain/formation';
import { FeeOrmEntity, FormationOrmEntity } from './formation.orm-entity';

function toFee(e: FeeOrmEntity): Fee {
  return { id: e.id, label: e.label, amount: e.amount, currency: e.currency, period: e.period,
    academicYear: e.academicYear, sourceUrl: e.sourceUrl, updatedAt: e.updatedAt };
}

function toFormation(e: FormationOrmEntity): Formation {
  const { fees = [], ...rest } = e;
  return { ...rest, fees: fees.map(toFee).sort((a, b) => a.label.localeCompare(b.label)) };
}

@Injectable()
export class TypeOrmFormationRepository extends FormationRepository {
  constructor(
    @InjectRepository(FormationOrmEntity) private readonly formations: Repository<FormationOrmEntity>,
    @InjectRepository(FeeOrmEntity) private readonly fees: Repository<FeeOrmEntity>,
  ) { super(); }

  async list(filter: FormationFilter): Promise<Formation[]> {
    const q = this.formations.createQueryBuilder('f').leftJoinAndSelect('f.fees', 'fee')
      .orderBy('f.school').addOrderBy('f.name');
    if (filter.school) q.andWhere('f.school = :school', { school: filter.school });
    if (filter.level) q.andWhere('f.level = :level', { level: filter.level });
    if (filter.active !== undefined) q.andWhere('f.active = :active', { active: filter.active });
    if (filter.search) q.andWhere('f.name ILIKE :search', { search: `%${filter.search}%` });
    return (await q.getMany()).map(toFormation);
  }

  async findById(id: string): Promise<Formation | null> {
    const e = await this.formations.findOne({ where: { id }, relations: { fees: true } });
    return e ? toFormation(e) : null;
  }

  async findByName(school: School, name: string): Promise<Formation | null> {
    const e = await this.formations.createQueryBuilder('f').leftJoinAndSelect('f.fees', 'fee')
      .where('f.school = :school AND lower(f.name) = lower(:name)', { school, name }).getOne();
    return e ? toFormation(e) : null;
  }

  async create(data: FormationData): Promise<Formation> {
    const saved = await this.formations.save(this.formations.create(data));
    return (await this.findById(saved.id))!;
  }

  async update(id: string, data: Partial<FormationData>): Promise<Formation | null> {
    if (Object.keys(data).length) await this.formations.update({ id }, data);
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    return ((await this.formations.delete({ id })).affected ?? 0) > 0;
  }

  async addFee(formationId: string, fee: FeeData): Promise<Fee> {
    const saved = await this.fees.save(this.fees.create({ ...fee, formationId }));
    await this.touch(formationId);
    return toFee(saved);
  }

  async updateFee(formationId: string, feeId: string, fee: Partial<FeeData>): Promise<Fee | null> {
    const found = await this.fees.findOneBy({ id: feeId, formationId });
    if (!found) return null;
    const saved = await this.fees.save(this.fees.merge(found, fee));
    await this.touch(formationId);
    return toFee(saved);
  }

  async deleteFee(formationId: string, feeId: string): Promise<boolean> {
    const deleted = ((await this.fees.delete({ id: feeId, formationId })).affected ?? 0) > 0;
    if (deleted) await this.touch(formationId);
    return deleted;
  }

  async count(): Promise<{ total: number; active: number }> {
    const [total, active] = await Promise.all([this.formations.count(), this.formations.countBy({ active: true })]);
    return { total, active };
  }

  /** Une formation dont un frais change est « modifiée » : sa date de mise à jour suit. */
  private async touch(formationId: string): Promise<void> {
    await this.formations.update({ id: formationId }, { updatedAt: new Date() });
  }
}
