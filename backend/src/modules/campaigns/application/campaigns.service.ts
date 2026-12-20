import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConflictError, InvalidInputError, NotFoundError } from '../../../common/domain/domain-error';
import { Page, PageQuery } from '../../../common/domain/page';
import { AiAssistant } from '../../ai/domain/ai.ports';
import { CandidateFilter, CandidateRepository } from '../../candidates/domain/candidate';
import { normalizePhone } from '../../candidates/domain/phone';
import { CampaignData, CampaignMessage, CampaignRepository, CampaignSummary } from '../domain/campaign';
import { OUTBOUND_CHANNELS, OutboundChannel } from '../domain/outbound-channel';

export interface CampaignAudience extends Omit<CandidateFilter, 'optOut'> {}
export interface ListedRecipient { name: string; phone: string }
export interface ImportReport { created: number; existing: number; invalid: string[] }

/** « Bonjour {prenom} » -> « Bonjour Amira » ; {nom} : nom complet. */
export function fillMessage(template: string, firstName: string, lastName: string | null): string {
  return template.replace(/\{\s*pr[ée]nom\s*\}/gi, firstName)
    .replace(/\{\s*nom\s*\}/gi, [firstName, lastName].filter(Boolean).join(' '));
}

/**
 * Campagnes de relance des nouveaux bacheliers : choisir les destinataires, faire rédiger chaque message par le
 * service IA (un à la fois, pour ménager le PC), relire, puis envoyer par le canal choisi.
 * Règle métier : un candidat qui a répondu STOP n'est jamais relancé (ni ajouté, ni envoyé).
 */
@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);
  private readonly jobs = new Map<string, Promise<void>>();
  private readonly byChannel: Map<string, OutboundChannel>;

  constructor(
    private readonly campaigns: CampaignRepository,
    private readonly candidates: CandidateRepository,
    private readonly assistant: AiAssistant,
    @Inject(OUTBOUND_CHANNELS) channels: OutboundChannel[],
  ) {
    this.byChannel = new Map(channels.map((c) => [c.channel, c]));
  }

  list(page: PageQuery): Promise<Page<CampaignSummary>> { return this.campaigns.list(page); }

  /** Canaux proposés et s'ils envoient vraiment (l'interface annonce les envois simulés). */
  channels(): { channel: string; live: boolean }[] {
    return [...this.byChannel.values()].map((c) => ({ channel: c.channel, live: c.live }));
  }

  async get(id: string): Promise<CampaignSummary & { messages: CampaignMessage[] }> {
    const campaign = await this.campaigns.findById(id);
    if (!campaign) throw new NotFoundError('Campagne');
    return { ...campaign, messages: await this.campaigns.messages(id) };
  }

  async create(data: CampaignData, audience: CampaignAudience, message?: string): Promise<CampaignSummary> {
    const recipients = (await this.candidates.listAll({ ...audience, optOut: false })).map((c) => c.id);
    if (!recipients.length) throw new InvalidInputError('Aucun destinataire : la sélection est vide ou tous ont répondu STOP.');
    const campaign = await this.campaigns.create(data, recipients);
    if (message) await this.fill(campaign.id, message);
    return (await this.campaigns.findById(campaign.id))!;
  }

  /**
   * Diffusion à une liste collée ou importée (nom, numéro) : chaque numéro retrouve sa fiche (même clé de téléphone)
   * ou en reçoit une ; les numéros illisibles sont signalés ; STOP reste exclu. Avec un message commun, la campagne
   * est prête à envoyer tout de suite ; sans, l'assistant rédige chaque message comme d'habitude.
   */
  async createForList(data: CampaignData, list: ListedRecipient[], message?: string): Promise<CampaignSummary & { imported: ImportReport }> {
    const report: ImportReport = { created: 0, existing: 0, invalid: [] };
    const ids = new Set<string>();
    for (const row of list) {
      if (!normalizePhone(row.phone) || normalizePhone(row.phone)!.length < 8) {
        report.invalid.push(row.phone);
        continue;
      }
      const found = await this.candidates.findByPhone(row.phone);
      if (found) {
        report.existing += 1;
        ids.add(found.id);
        continue;
      }
      const [firstName, ...rest] = row.name.trim().split(/\s+/);
      const created = await this.candidates.create({ firstName: firstName || 'Candidat', lastName: rest.join(' ') || null, phone: row.phone });
      report.created += 1;
      ids.add(created.id);
    }
    if (!ids.size) throw new InvalidInputError('Aucun numéro valide dans la liste.');
    const summary = await this.create(data, { ids: [...ids] }, message);
    return { ...summary, imported: report };
  }

  /** Message commun : chaque destinataire reçoit le texte avec son prénom ; la campagne est prête à envoyer. */
  private async fill(campaignId: string, template: string): Promise<void> {
    for (const m of await this.campaigns.messages(campaignId)) {
      const r = m.candidate;
      await this.campaigns.updateMessage(m.id, { content: fillMessage(template, r?.firstName ?? '', r?.lastName ?? null), status: 'generated', error: null });
    }
    await this.campaigns.setStatus(campaignId, 'ready');
  }

  async remove(id: string): Promise<void> {
    if (this.jobs.has(id)) throw new ConflictError('La rédaction est en cours : attendez la fin.');
    if (!(await this.campaigns.delete(id))) throw new NotFoundError('Campagne');
  }

  /** Lance la rédaction des messages à faire (en tâche de fond) ; l'interface suit l'avancement. */
  async startGeneration(id: string): Promise<{ queued: number }> {
    const campaign = await this.campaigns.findById(id);
    if (!campaign) throw new NotFoundError('Campagne');
    if (this.jobs.has(id)) throw new ConflictError('La rédaction est déjà en cours.');
    if (campaign.status === 'sent') throw new ConflictError('Campagne déjà envoyée.');
    const todo = await this.campaigns.messages(id, ['pending', 'failed']);
    if (!todo.length) return { queued: 0 };
    await this.campaigns.setStatus(id, 'generating');
    const job = this.generate(campaign, todo)
      .catch((error) => this.logger.error(`Rédaction de la campagne ${id} : ${error instanceof Error ? error.message : error}`))
      .finally(async () => {
        this.jobs.delete(id);
        await this.campaigns.setStatus(id, 'ready').catch(() => undefined);
      });
    this.jobs.set(id, job);
    return { queued: todo.length };
  }

  /** Attendre la fin d'une rédaction (tests, arrêt propre). */
  async idle(id: string): Promise<void> { await this.jobs.get(id); }

  async editMessage(campaignId: string, messageId: string, content: string): Promise<CampaignMessage> {
    const message = await this.campaigns.findMessage(campaignId, messageId);
    if (!message) throw new NotFoundError('Message');
    if (message.status === 'sent' || message.status === 'simulated') throw new ConflictError('Message déjà envoyé.');
    await this.campaigns.updateMessage(messageId, { content, status: 'generated', error: null });
    return (await this.campaigns.findMessage(campaignId, messageId))!;
  }

  async send(id: string): Promise<CampaignSummary> {
    const campaign = await this.campaigns.findById(id);
    if (!campaign) throw new NotFoundError('Campagne');
    if (this.jobs.has(id)) throw new ConflictError('La rédaction est en cours : attendez la fin.');
    const ready = await this.campaigns.messages(id, ['generated']);
    if (!ready.length) throw new InvalidInputError('Aucun message rédigé à envoyer.');
    const channel = this.byChannel.get(campaign.channel);
    if (!channel) throw new InvalidInputError(`Canal non pris en charge : ${campaign.channel}.`);
    for (const message of ready) {
      const recipient = message.candidate!;
      const reason = recipient.optOut ? 'A répondu STOP.' : channel.unreachable(recipient);
      if (reason) {
        await this.campaigns.updateMessage(message.id, { status: 'skipped', error: reason });
        continue;
      }
      try {
        const delivery = await channel.deliver(recipient, message.content!, { campaignId: id, campaignName: campaign.name });
        await this.campaigns.updateMessage(message.id, { status: delivery.status, sentAt: new Date(), error: null });
      } catch (error) {
        await this.campaigns.updateMessage(message.id, { status: 'failed', error: error instanceof Error ? error.message : 'Envoi impossible.' });
      }
    }
    await this.campaigns.setStatus(id, 'sent');
    return (await this.campaigns.findById(id))!;
  }

  private async generate(campaign: CampaignSummary, todo: CampaignMessage[]): Promise<void> {
    for (const message of todo) {
      const candidate = await this.candidates.findById(message.candidateId);
      if (!candidate || candidate.optOut) {
        await this.campaigns.updateMessage(message.id, { status: 'skipped', error: 'A répondu STOP.' });
        continue;
      }
      try {
        const out = await this.assistant.relance({
          first_name: candidate.firstName, bac_section: candidate.bacSection, interests: candidate.interests.join(', ') || null,
          school: candidate.school, lang: campaign.lang, channel: campaign.channel, phase: campaign.phase,
        });
        await this.campaigns.updateMessage(message.id, { content: out.message, status: 'generated', error: null });
      } catch (error) {
        await this.campaigns.updateMessage(message.id, { status: 'failed', error: error instanceof Error ? error.message : 'Rédaction impossible.' });
      }
    }
  }
}
