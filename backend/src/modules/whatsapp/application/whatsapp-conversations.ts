import { Injectable } from '@nestjs/common';
import { Candidate } from '../../candidates/domain/candidate';
import { CandidateRepository } from '../../candidates/domain/candidate';
import { normalizePhone } from '../../candidates/domain/phone';
import { Conversation, ConversationRepository } from '../../conversations/domain/conversation';

export const WHATSAPP_CHANNEL = 'whatsapp';

/** Retrouve (ou crée) la fiche et la conversation WhatsApp d'un numéro : une conversation suivie par candidat. */
@Injectable()
export class WhatsAppConversations {
  constructor(private readonly candidates: CandidateRepository, private readonly conversations: ConversationRepository) {}

  async candidateFor(from: string, name: string | null): Promise<Candidate> {
    const found = await this.candidates.findByPhone(from);
    if (found) return found;
    const [firstName, ...rest] = (name ?? '').trim().split(/\s+/).filter(Boolean);
    return this.candidates.create({
      firstName: (firstName || 'Contact WhatsApp').slice(0, 60), lastName: rest.join(' ').slice(0, 60) || null,
      phone: `+${normalizePhone(from)}`,
    });
  }

  async conversationFor(candidate: Candidate): Promise<Conversation> {
    return (await this.conversations.findOpenByCandidate(candidate.id, WHATSAPP_CHANNEL))
      ?? this.conversations.create({
        userId: candidate.userId, candidateId: candidate.id, channel: WHATSAPP_CHANNEL,
        title: `WhatsApp ${candidate.firstName}`.slice(0, 200),
      });
  }
}
