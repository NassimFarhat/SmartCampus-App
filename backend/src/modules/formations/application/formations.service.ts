import { Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError } from '../../../common/domain/domain-error';
import { Fee, FeeData, Formation, FormationData, FormationFilter, FormationRepository } from '../domain/formation';

/** Cas d'usage de l'administration des formations et des frais. */
@Injectable()
export class FormationsService {
  constructor(private readonly formations: FormationRepository) {}

  list(filter: FormationFilter): Promise<Formation[]> { return this.formations.list(filter); }

  async get(id: string): Promise<Formation> {
    const formation = await this.formations.findById(id);
    if (!formation) throw new NotFoundError('Formation');
    return formation;
  }

  async create(data: FormationData): Promise<Formation> {
    await this.ensureUniqueName(data.school, data.name);
    return this.formations.create(data);
  }

  async update(id: string, data: Partial<FormationData>): Promise<Formation> {
    const current = await this.get(id);
    if (data.name || data.school) await this.ensureUniqueName(data.school ?? current.school, data.name ?? current.name, id);
    return (await this.formations.update(id, data))!;
  }

  async remove(id: string): Promise<void> {
    if (!(await this.formations.delete(id))) throw new NotFoundError('Formation');
  }

  async addFee(formationId: string, fee: FeeData): Promise<Fee> {
    const formation = await this.get(formationId);
    if (formation.fees.some((f) => f.label.toLowerCase() === fee.label.toLowerCase())) {
      throw new ConflictError(`Cette formation a déjà un frais « ${fee.label} ».`);
    }
    return this.formations.addFee(formationId, fee);
  }

  async updateFee(formationId: string, feeId: string, fee: Partial<FeeData>): Promise<Fee> {
    const updated = await this.formations.updateFee(formationId, feeId, fee);
    if (!updated) throw new NotFoundError('Frais');
    return updated;
  }

  async removeFee(formationId: string, feeId: string): Promise<void> {
    if (!(await this.formations.deleteFee(formationId, feeId))) throw new NotFoundError('Frais');
  }

  private async ensureUniqueName(school: Formation['school'], name: string, exceptId?: string): Promise<void> {
    const existing = await this.formations.findByName(school, name);
    if (existing && existing.id !== exceptId) throw new ConflictError(`${school} a déjà une formation « ${name} ».`);
  }
}
