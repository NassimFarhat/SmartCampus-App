import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Page, PageQuery, pageOf } from '../../../common/domain/page';
import {
  Campaign, CampaignData, CampaignMessage, CampaignRepository, CampaignStatus, CampaignSummary, MessagePatch, MessageStatus,
} from '../domain/campaign';
import { CampaignMessageOrmEntity, CampaignOrmEntity } from './campaign.orm-entity';

@Injectable()
export class TypeOrmCampaignRepository extends CampaignRepository {
  constructor(
    @InjectRepository(CampaignOrmEntity) private readonly campaigns: Repository<CampaignOrmEntity>,
    @InjectRepository(CampaignMessageOrmEntity) private readonly messagesRepo: Repository<CampaignMessageOrmEntity>,
    @InjectDataSource() private readonly db: DataSource,
  ) { super(); }

  create(data: CampaignData, candidateIds: string[]): Promise<Campaign> {
    return this.db.transaction(async (tx) => {
      const campaign = await tx.getRepository(CampaignOrmEntity).save(tx.getRepository(CampaignOrmEntity).create(data));
      await tx.getRepository(CampaignMessageOrmEntity).insert(candidateIds.map((candidateId) => ({ campaignId: campaign.id, candidateId })));
      return campaign;
    });
  }

  async list(page: PageQuery): Promise<Page<CampaignSummary>> {
    const [rows, total] = await this.campaigns.findAndCount({
      order: { createdAt: 'DESC' }, skip: (page.page - 1) * page.size, take: page.size,
    });
    const counts = await this.countsFor(rows.map((r) => r.id));
    return pageOf(rows.map((r) => summary(r, counts.get(r.id))), total, page);
  }

  async findById(id: string): Promise<CampaignSummary | null> {
    const row = await this.campaigns.findOneBy({ id });
    return row ? summary(row, (await this.countsFor([id])).get(id)) : null;
  }

  async setStatus(id: string, status: CampaignStatus): Promise<void> { await this.campaigns.update({ id }, { status }); }

  async messages(campaignId: string, statuses?: MessageStatus[]): Promise<CampaignMessage[]> {
    const rows = await this.messagesRepo.find({
      where: { campaignId, ...(statuses ? { status: In(statuses) } : {}) }, relations: { candidate: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return rows.map(toMessage);
  }

  async findMessage(campaignId: string, messageId: string): Promise<CampaignMessage | null> {
    const row = await this.messagesRepo.findOne({ where: { id: messageId, campaignId }, relations: { candidate: true } });
    return row ? toMessage(row) : null;
  }

  async updateMessage(messageId: string, patch: MessagePatch): Promise<void> { await this.messagesRepo.update({ id: messageId }, patch); }

  async delete(id: string): Promise<boolean> { return ((await this.campaigns.delete({ id })).affected ?? 0) > 0; }

  async count(): Promise<{ total: number; sent: number }> {
    const [total, sent] = await Promise.all([this.campaigns.count(), this.campaigns.countBy({ status: 'sent' })]);
    return { total, sent };
  }

  private async countsFor(ids: string[]): Promise<Map<string, Partial<Record<MessageStatus, number>>>> {
    const out = new Map<string, Partial<Record<MessageStatus, number>>>();
    if (!ids.length) return out;
    const rows = await this.messagesRepo.createQueryBuilder('m').select('m.campaignId', 'campaignId').addSelect('m.status', 'status')
      .addSelect('COUNT(*)::int', 'n').where('m.campaignId IN (:...ids)', { ids }).groupBy('m.campaignId').addGroupBy('m.status')
      .getRawMany<{ campaignId: string; status: MessageStatus; n: number }>();
    for (const r of rows) out.set(r.campaignId, { ...out.get(r.campaignId), [r.status]: r.n });
    return out;
  }
}

function summary(row: CampaignOrmEntity, counts: Partial<Record<MessageStatus, number>> = {}): CampaignSummary {
  return { ...row, counts, recipients: Object.values(counts).reduce((a, b) => a + (b ?? 0), 0) };
}

function toMessage({ candidate, ...m }: CampaignMessageOrmEntity): CampaignMessage {
  return {
    ...m,
    candidate: candidate && {
      id: candidate.id, userId: candidate.userId, firstName: candidate.firstName, lastName: candidate.lastName,
      email: candidate.email, phone: candidate.phone, optOut: candidate.optOut,
    },
  };
}
