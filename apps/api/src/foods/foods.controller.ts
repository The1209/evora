import {
  BadGatewayException,
  Body,
  Controller,
  HttpCode,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { minutes, SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { findProducts, ProviderError } from '@health/providers';
import type { Request } from 'express';
import { z } from 'zod';
import { AuthService } from '../auth/auth.service.js';
import { Validate } from '../auth/schemas.js';
import { readSessionToken } from '../auth/session-cookie.js';
import type { ApiConfig } from '../config.js';
import { API_CONFIG } from '../prisma.service.js';

const searchSchema = z.object({ query: z.string().trim().min(2).max(80) });

@Controller('foods')
export class FoodsController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
  ) {}

  /** Passe par ce serveur : Open Food Facts ne reçoit que le texte cherché. */
  @Post('search')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ account: true })
  // Limite de recherche d'Open Food Facts, comptée par adresse de serveur.
  @Throttle({ instance: { limit: 10, ttl: minutes(1) } })
  async search(
    @Req() request: Request,
    @Body(new Validate(searchSchema)) { query }: z.infer<typeof searchSchema>,
  ) {
    await this.auth.requireAccount(readSessionToken(request));
    try {
      return { products: await findProducts(this.config.fetch ?? fetch, query) };
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      throw new BadGatewayException({ code: `provider_${error.code}` });
    }
  }
}
