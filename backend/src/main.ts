import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { DomainExceptionFilter } from './common/presentation/domain-exception.filter';
import { LoggingInterceptor } from './common/presentation/logging.interceptor';
import { AppConfig } from './config/app-config';

/** Réglages communs à l'application et aux tests de bout en bout (mêmes tuyaux des deux côtés). */
export function configureApp(app: NestExpressApplication, config: AppConfig): void {
  app.use(helmet());
  app.enableCors({ origin: config.frontendOrigin, credentials: false });
  app.useBodyParser('json', { limit: '1mb' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new DomainExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.enableShutdownHooks();
}

async function bootstrap(): Promise<void> {
  // rawBody : la signature des webhooks WhatsApp se vérifie sur le corps exact reçu
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false, rawBody: true });
  const config = app.get(AppConfig);
  configureApp(app, config);
  const docs = new DocumentBuilder()
    .setTitle('SmartCampus — API métier')
    .setDescription('Backend NestJS de la plateforme d’admission IIT / ISB : comptes, candidats, conversations, '
      + 'formations et frais, campagnes de relance, FAQ, administration du service IA.')
    .setVersion('1.0').addBearerAuth().build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, docs));
  await app.listen(config.port, process.env.HOST || '127.0.0.1'); // conteneur : HOST=0.0.0.0 (docker-compose.yml)
  new Logger('Bootstrap').log(`API sur http://127.0.0.1:${config.port}/api — documentation : /api/docs`);
}

if (require.main === module) void bootstrap();
