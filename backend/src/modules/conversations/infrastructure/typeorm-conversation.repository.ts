import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Page, PageQuery, pageOf } from '../../../common/domain/page';
import {
  Conversation, ConversationFilter, ConversationRepository, ConversationStats, ConversationSummary, Message, MessageMeta,
  MessageRole, UnansweredQuestion,
} from '../domain/conversation';
import { ConversationOrmEntity, MessageOrmEntity } from './conversation.orm-entity';

@Injectable()
export class TypeOrmConversationRepository extends ConversationRepository {
  constructor(
    @InjectRepository(ConversationOrmEntity) private readonly conversations: Repository<ConversationOrmEntity>,
    @InjectRepository(MessageOrmEntity) private readonly messagesRepo: Repository<MessageOrmEntity>,
    @InjectDataSource() private readonly db: DataSource,
  ) { super(); }

  create(data: Pick<Conversation, 'userId' | 'candidateId' | 'title' | 'channel'>): Promise<Conversation> {
    return this.conversations.save(this.conversations.create(data)).then(strip);
  }

  async findById(id: string): Promise<Conversation | null> {
    const c = await this.conversations.findOneBy({ id });
    return c ? strip(c) : null;
  }

  async list(filter: ConversationFilter, page: PageQuery): Promise<Page<ConversationSummary>> {
    const q = this.conversations.createQueryBuilder('c').leftJoin('c.user', 'u')
      .leftJoin('app_candidates', 'cand', 'cand.id = c."candidateId"')
      .select(['c.id', 'c.userId', 'c.candidateId', 'c.title', 'c.channel', 'c.status', 'c.createdAt', 'c.lastMessageAt'])
      .addSelect('u.email', 'ownerEmail')
      .addSelect(`NULLIF(concat_ws(' ', cand."firstName", cand."lastName"), '')`, 'candidateName')
      .addSelect('cand.phone', 'candidatePhone')
      .addSelect('(SELECT COUNT(*)::int FROM app_messages m WHERE m."conversationId" = c.id)', 'messageCount')
      .addSelect(`(SELECT m.content FROM app_messages m WHERE m."conversationId" = c.id ORDER BY m."createdAt" DESC LIMIT 1)`,
        'lastMessage');
    if (filter.userId) q.andWhere('c.userId = :userId', { userId: filter.userId });
    if (filter.status) q.andWhere('c.status = :status', { status: filter.status });
    if (filter.search) {
      q.andWhere(`(c.title ILIKE :s OR u.email ILIKE :s OR cand.phone ILIKE :s OR cand."firstName" ILIKE :s OR EXISTS (SELECT 1 FROM app_messages m
        WHERE m."conversationId" = c.id AND m.content ILIKE :s))`, { s: `%${filter.search}%` });
    }
    const total = await q.getCount();
    const { entities, raw } = await q.orderBy('c.lastMessageAt', 'DESC')
      .offset((page.page - 1) * page.size).limit(page.size).getRawAndEntities();
    const items = entities.map((c, i) => ({
      ...strip(c), ownerEmail: raw[i]?.ownerEmail ?? null, messageCount: Number(raw[i]?.messageCount ?? 0),
      lastMessage: raw[i]?.lastMessage ?? null, candidateName: raw[i]?.candidateName ?? null,
      candidatePhone: raw[i]?.candidatePhone ?? null,
    }));
    return pageOf(items, total, page);
  }

  async findOpenByCandidate(candidateId: string, channel: string): Promise<Conversation | null> {
    const c = await this.conversations.createQueryBuilder('c')
      .where('c.candidateId = :candidateId AND c.channel = :channel AND c.status <> :closed', { candidateId, channel, closed: 'closed' })
      .orderBy('c.lastMessageAt', 'DESC').getOne();
    return c ? strip(c) : null;
  }

  async hasWhatsAppMessage(waMessageId: string): Promise<boolean> {
    return this.messagesRepo.createQueryBuilder('m').where(`m.meta->>'waMessageId' = :waMessageId`, { waMessageId }).getExists();
  }

  async lastInboundAt(candidateId: string, channel: string): Promise<Date | null> {
    const row = await this.messagesRepo.createQueryBuilder('m')
      .innerJoin(ConversationOrmEntity, 'c', 'c.id = m."conversationId"')
      .select('MAX(m.createdAt)', 'at')
      .where(`c."candidateId" = :candidateId AND c.channel = :channel AND m.role = 'user'`, { candidateId, channel })
      .getRawOne<{ at: Date | null }>();
    return row?.at ? new Date(row.at) : null;
  }

  async updateMessageMeta(messageId: string, meta: MessageMeta): Promise<void> {
    await this.messagesRepo.update({ id: messageId }, { meta });
  }

  messages(conversationId: string): Promise<Message[]> {
    return this.messagesRepo.find({ where: { conversationId }, order: { createdAt: 'ASC' } });
  }

  async lastMessages(conversationId: string, limit: number): Promise<Message[]> {
    if (limit <= 0) return [];
    const rows = await this.messagesRepo.find({ where: { conversationId }, order: { createdAt: 'DESC' }, take: limit });
    return rows.reverse();
  }

  async addMessage(conversationId: string, role: MessageRole, content: string, meta: MessageMeta = {}): Promise<Message> {
    return this.db.transaction(async (tx) => {
      const message = await tx.getRepository(MessageOrmEntity).save({ conversationId, role, content, meta });
      await tx.getRepository(ConversationOrmEntity).update({ id: conversationId }, { lastMessageAt: message.createdAt });
      return message;
    });
  }

  async update(id: string, data: Partial<Pick<Conversation, 'title' | 'status'>>): Promise<Conversation | null> {
    await this.conversations.update({ id }, data);
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> { return ((await this.conversations.delete({ id })).affected ?? 0) > 0; }

  async unanswered(limit: number): Promise<UnansweredQuestion[]> {
    const rows = await this.messagesRepo.createQueryBuilder('m')
      .select(`m.meta->>'question'`, 'question').addSelect('m.conversationId', 'conversationId')
      .addSelect('m.createdAt', 'askedAt')
      .where(`m.role = 'assistant' AND (m.meta->>'abstained')::boolean IS TRUE AND m.meta->>'question' IS NOT NULL`)
      .orderBy('m.createdAt', 'DESC').limit(limit).getRawMany<UnansweredQuestion>();
    return rows;
  }

  /** Réponses de l'assistant à une question (les premiers messages des campagnes ne sont pas des réponses). */
  async stats(): Promise<ConversationStats> {
    const answer = `role = 'assistant' AND meta->>'campaignId' IS NULL`;
    const one = async <T>(sql: string): Promise<T> => (await this.db.query(sql))[0] as T;
    const grouped = async (key: string) => Object.fromEntries(
      (await this.db.query(`SELECT COALESCE(meta->>'${key}', '') AS k, COUNT(*)::int AS n FROM app_messages
        WHERE ${answer} GROUP BY 1 ORDER BY 2 DESC`) as { k: string; n: number }[])
        .map((r) => [r.k || 'aucun', r.n]));
    const totals = await one<{ conversations: number; handoffs: number }>(`SELECT COUNT(*)::int AS conversations,
      COUNT(*) FILTER (WHERE status = 'handoff')::int AS handoffs FROM app_conversations`);
    const answers = await one<{ messages: number; answers: number; abstained: number; latency: number | null }>(`SELECT
      COUNT(*)::int AS messages, COUNT(*) FILTER (WHERE ${answer})::int AS answers,
      COUNT(*) FILTER (WHERE ${answer} AND (meta->>'abstained')::boolean)::int AS abstained,
      AVG((meta->>'latencyMs')::int) FILTER (WHERE ${answer} AND (meta->>'latencyMs') IS NOT NULL) AS latency
      FROM app_messages`);
    const perDay = (await this.db.query(`SELECT to_char(d, 'YYYY-MM-DD') AS day, COUNT(m.id)::int AS messages
      FROM generate_series(current_date - 6, current_date, interval '1 day') d
      LEFT JOIN app_messages m ON m."createdAt"::date = d::date GROUP BY d ORDER BY d`)) as { day: string; messages: number }[];
    return {
      conversations: totals.conversations, handoffs: totals.handoffs, messages: answers.messages, answers: answers.answers,
      abstained: answers.abstained, averageLatencyMs: answers.latency === null ? null : Math.round(Number(answers.latency)),
      byIntent: await grouped('intent'), byAgent: await grouped('agent'), byLanguage: await grouped('language'), perDay,
    };
  }
}

function strip({ user: _user, ...c }: ConversationOrmEntity): Conversation {
  return c;
}
