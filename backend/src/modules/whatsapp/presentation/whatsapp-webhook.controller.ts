import { createHmac, timingSafeEqual } from 'node:crypto';
import { Body, Controller, ForbiddenException, Get, Header, HttpCode, Logger, Post, Query, RawBodyRequest, Req } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../../../common/auth/decorators';
import { AppConfig } from '../../../config/app-config';
import { WhatsAppService } from '../application/whatsapp.service';

/**
 * Webhook appelé par Meta (seule route ouverte sur internet, par la passerelle du tunnel).
 * GET : vérification de l'abonnement (jeton partagé). POST : messages reçus, signés par Meta avec le secret de
 * l'application ; une charge non signée ou mal signée est refusée. Réponse 200 immédiate, traitement ensuite.
 */
@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller('api/whatsapp/webhook')
export class WhatsAppWebhookController {
  private readonly logger = new Logger(WhatsAppWebhookController.name);

  constructor(private readonly whatsapp: WhatsAppService, private readonly config: AppConfig) {}

  @Get()
  @Header('Content-Type', 'text/plain')
  verify(@Query('hub.mode') mode: string, @Query('hub.verify_token') token: string, @Query('hub.challenge') challenge: string): string {
    const expected = this.config.whatsapp.verifyToken;
    if (mode !== 'subscribe' || !expected || !safeEqual(token ?? '', expected)) throw new ForbiddenException('Jeton de vérification refusé.');
    return challenge ?? '';
  }

  @Post()
  @HttpCode(200)
  receive(@Req() req: RawBodyRequest<Request>, @Body() body: unknown): { received: true } {
    const secret = this.config.whatsapp.appSecret;
    const signature = req.header('x-hub-signature-256') ?? '';
    const expected = `sha256=${createHmac('sha256', secret).update(req.rawBody ?? Buffer.alloc(0)).digest('hex')}`;
    if (!secret || !req.rawBody || !safeEqual(signature, expected)) {
      this.logger.warn('Webhook WhatsApp refusé : signature absente ou fausse (WHATSAPP_APP_SECRET ?).');
      throw new ForbiddenException('Signature refusée.');
    }
    void this.whatsapp.receive(body);
    return { received: true };
  }
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
