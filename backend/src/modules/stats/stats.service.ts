import { Injectable } from '@nestjs/common';
import { CampaignRepository } from '../campaigns/domain/campaign';
import { CandidateRepository } from '../candidates/domain/candidate';
import { ConversationRepository } from '../conversations/domain/conversation';
import { FaqRepository } from '../faq/domain/faq';
import { FormationRepository } from '../formations/domain/formation';
import { Role } from '../../common/domain/role';
import { UserRepository } from '../users/domain/user';

/** Tableau de bord : chiffres lus dans chaque module à travers ses ports (aucune requête SQL ici). */
@Injectable()
export class StatsService {
  constructor(
    private readonly users: UserRepository,
    private readonly candidates: CandidateRepository,
    private readonly conversations: ConversationRepository,
    private readonly formations: FormationRepository,
    private readonly faq: FaqRepository,
    private readonly campaigns: CampaignRepository,
  ) {}

  async overview() {
    const [admins, candidateAccounts, candidates, conversations, formations, faq, campaigns] = await Promise.all([
      this.users.countByRole(Role.Admin), this.users.countByRole(Role.Candidate), this.candidates.stats(), this.conversations.stats(), this.formations.count(),
      this.faq.list({}), this.campaigns.count(),
    ]);
    return {
      users: { admins, candidates: candidateAccounts }, candidates, conversations, formations, campaigns,
      faq: { total: faq.length, published: faq.filter((f) => f.published).length },
    };
  }
}
