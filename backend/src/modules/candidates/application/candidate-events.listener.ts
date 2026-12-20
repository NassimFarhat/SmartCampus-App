import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ConversationAnsweredEvent, UserRegisteredEvent } from '../../../common/domain/events';
import { CandidatesService } from './candidates.service';

/** Observateur : réagit aux événements des autres modules sans qu'ils dépendent du module « candidats ». */
@Injectable()
export class CandidateEventsListener {
  private readonly logger = new Logger(CandidateEventsListener.name);

  constructor(private readonly candidates: CandidatesService) {}

  @OnEvent(UserRegisteredEvent.NAME)
  async onUserRegistered(event: UserRegisteredEvent): Promise<void> {
    await this.candidates.createForUser(event.userId, event.fullName, event.email);
  }

  @OnEvent(ConversationAnsweredEvent.NAME, { async: true })
  async onConversationAnswered(event: ConversationAnsweredEvent): Promise<void> {
    try {
      await this.candidates.applyConversation(event.candidateId, event.profile, event.stage, event.handoff, event.optOut);
    } catch (error) {
      this.logger.warn(`Fiche du candidat non mise à jour : ${error instanceof Error ? error.message : error}`);
    }
  }
}
