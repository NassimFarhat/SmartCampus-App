import { Logger } from '@nestjs/common';

// Tests unitaires : le journal des services (envois simulés, événements WhatsApp) ne pollue pas la sortie.
Logger.overrideLogger(false);
