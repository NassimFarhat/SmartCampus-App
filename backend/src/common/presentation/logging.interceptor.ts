import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

/** Une ligne de journal par requête : méthode, route, code, durée (aucun contenu de message). */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const started = Date.now();
    return next.handle().pipe(
      tap({
        next: () => this.log(req, http.getResponse<Response>().statusCode, started),
        error: () => this.log(req, 'erreur', started),
      }),
    );
  }

  private log(req: Request, status: number | string, started: number): void {
    this.logger.log(`${req.method} ${req.originalUrl.split('?')[0]} ${status} ${Date.now() - started} ms`);
  }
}
