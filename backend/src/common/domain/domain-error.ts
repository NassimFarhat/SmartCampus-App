/**
 * Erreurs du domaine : les services les lèvent sans rien savoir de HTTP ; un seul filtre
 * (common/presentation/domain-exception.filter.ts) les traduit en codes HTTP.
 */
export abstract class DomainError extends Error {
  abstract readonly kind: 'not_found' | 'conflict' | 'forbidden' | 'invalid' | 'unauthorized' | 'unavailable';

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends DomainError {
  readonly kind = 'not_found' as const;
  constructor(what: string) { super(`${what} introuvable.`); }
}

export class ConflictError extends DomainError {
  readonly kind = 'conflict' as const;
  constructor(message: string) { super(message); }
}

export class ForbiddenError extends DomainError {
  readonly kind = 'forbidden' as const;
  constructor(message = 'Accès refusé.') { super(message); }
}

export class InvalidInputError extends DomainError {
  readonly kind = 'invalid' as const;
  constructor(message: string) { super(message); }
}

export class UnauthorizedError extends DomainError {
  readonly kind = 'unauthorized' as const;
  constructor(message = 'Identifiants invalides.') { super(message); }
}

/** Un service extérieur (le service IA) ne répond pas ou répond une erreur ; status = code qu'il a renvoyé. */
export class ServiceUnavailableError extends DomainError {
  readonly kind = 'unavailable' as const;
  constructor(message: string, readonly status = 503) { super(message); }
}
