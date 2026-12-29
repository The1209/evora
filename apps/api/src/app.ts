import { Controller, Get, Inject, Module, type DynamicModule } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import type { NextFunction, Request, Response } from 'express';
import { AssistantController } from './assistant/assistant.controller.js';
import { AssistantService } from './assistant/assistant.service.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService, hashToken } from './auth/auth.service.js';
import { readSessionToken } from './auth/session-cookie.js';
import { ConnectionsController } from './connections/connections.controller.js';
import { ConnectionsService } from './connections/connections.service.js';
import { DataController } from './data/data.controller.js';
import { DataService } from './data/data.service.js';
import { EntriesController } from './entries/entries.controller.js';
import { EntriesService } from './entries/entries.service.js';
import { FoodsController } from './foods/foods.controller.js';
import type { ApiConfig } from './config.js';
import { API_CONFIG, PrismaService } from './prisma.service.js';

/** Compte visé par la requête : l'adresse saisie, sinon la session en cours. */
function targetAccount(request: Record<string, unknown>): string {
  const { body } = request as unknown as Request;
  const email = (body as { email?: unknown } | undefined)?.email;
  if (typeof email === 'string') return email.trim().toLowerCase().slice(0, 254);
  return hashToken(readSessionToken(request as unknown as Request) ?? '');
}

@Controller('health')
class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}

@Module({})
export class AppModule {
  static with(config: ApiConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ThrottlerModule.forRoot([
          { name: 'account', limit: 10, ttl: minutes(15), getTracker: targetAccount },
          // Toutes les requêtes viennent du serveur web : cette limite protège l'instance entière
          // contre l'épuisement du processeur par le hachage.
          { name: 'instance', limit: 60, ttl: minutes(1), getTracker: () => 'instance' },
        ]),
      ],
      controllers: [
        AssistantController,
        AuthController,
        ConnectionsController,
        DataController,
        EntriesController,
        FoodsController,
        HealthController,
      ],
      providers: [
        { provide: API_CONFIG, useValue: config },
        PrismaService,
        AuthService,
        DataService,
        EntriesService,
        AssistantService,
        ConnectionsService,
      ],
    };
  }
}

/** Refuse les écritures lancées depuis un autre site, en complément du cookie `SameSite`. */
const requireKnownOrigin =
  (origins: string[]) => (request: Request, response: Response, next: NextFunction) => {
    const isRead = request.method === 'GET' || request.method === 'HEAD';
    if (isRead || origins.includes(request.headers.origin ?? '')) return next();
    response.status(403).json({ code: 'forbidden_origin' });
  };

export async function createApp(config: ApiConfig): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(config), {
    logger: ['error', 'warn'],
    bodyParser: false,
  });
  app.disable('x-powered-by');
  app.use(requireKnownOrigin(config.webOrigins));
  app.useBodyParser('json', { limit: '4mb' });
  app.enableShutdownHooks();
  return app;
}
