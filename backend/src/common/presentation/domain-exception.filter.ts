import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { DomainError, ServiceUnavailableError } from '../domain/domain-error';

const STATUS: Record<DomainError['kind'], number> = {
  not_found: HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
  forbidden: HttpStatus.FORBIDDEN,
  invalid: HttpStatus.UNPROCESSABLE_ENTITY,
  unauthorized: HttpStatus.UNAUTHORIZED,
  unavailable: HttpStatus.SERVICE_UNAVAILABLE,
};

/** Traduit une erreur du domaine en réponse HTTP ; le domaine ne connaît pas HTTP. */
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(error: DomainError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    let status = STATUS[error.kind];
    if (error instanceof ServiceUnavailableError && [502, 503, 504, 409, 422, 404].includes(error.status)) {
      status = error.status; // le sens de l'erreur du service IA est gardé (trop lent, occupé, invalide…)
    }
    if (status >= 500) this.logger.warn(`${error.name}: ${error.message}`);
    if (response.headersSent) return; // flux SSE déjà commencé : l'erreur a été envoyée comme événement
    response.status(status).json({ statusCode: status, error: error.name, message: error.message });
  }
}
