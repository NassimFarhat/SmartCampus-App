/**
 * Événements d'intégration entre modules (noyau partagé). Le module qui publie ne sait pas qui écoute :
 * l'inscription crée la fiche du candidat, une réponse de l'assistant met à jour son profil (patron Observateur).
 */
export class UserRegisteredEvent {
  static readonly NAME = 'user.registered';
  constructor(readonly userId: string, readonly email: string, readonly fullName: string) {}
}

/** Ce que la réponse de l'assistant a appris du candidat (profil lu dans la conversation, étape, relais, STOP). */
export class ConversationAnsweredEvent {
  static readonly NAME = 'conversation.answered';
  constructor(
    readonly candidateId: string,
    readonly profile: Record<string, unknown>,
    readonly stage: string,
    readonly handoff: boolean,
    readonly optOut: boolean,
  ) {}
}
