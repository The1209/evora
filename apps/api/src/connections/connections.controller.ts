import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { SyncedSource } from '@health/types';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { Validate } from '../auth/schemas.js';
import { readSessionToken } from '../auth/session-cookie.js';
import type { ApiConfig } from '../config.js';
import { API_CONFIG } from '../prisma.service.js';
import { ConnectionsService } from './connections.service.js';
import { connectSchema, providerSchema, type ConnectInput } from './schemas.js';

const provider = new Validate(providerSchema);
const asText = (value: unknown) =>
  typeof value === 'string' && value.length <= 4096 ? value : undefined;

@Controller('connections')
export class ConnectionsController {
  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(ConnectionsService) private readonly connections: ConnectionsService,
  ) {}

  @Get()
  async list(@Req() request: Request) {
    return this.connections.list(await this.userId(request));
  }

  @Post(':provider')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  async connect(
    @Req() request: Request,
    @Param('provider', provider) id: SyncedSource,
    @Body(new Validate(connectSchema)) input: ConnectInput,
  ) {
    return this.connections.connect(await this.userId(request), id, input);
  }

  /** Le navigateur revient ici depuis le fournisseur : la réponse est toujours une page du site. */
  @Get(':provider/callback')
  async callback(
    @Req() request: Request,
    @Param('provider', provider) id: SyncedSource,
    @Query() query: Record<string, unknown>,
    @Res() response: Response,
  ) {
    const site = this.config.webOrigins[0];
    const user = await this.auth.findAccount(readSessionToken(request));
    // Le code d'autorisation figure dans l'adresse : elle ne doit être ni gardée ni transmise.
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (!user) return response.redirect(303, `${site}/connexion`);
    const error = await this.connections.finishAuthorization(user.id, id, {
      code: asText(query.code),
      state: asText(query.state),
      error: asText(query.error),
    });
    return response.redirect(303, `${site}/sources/${id}?connexion=${error ?? 'ok'}`);
  }

  @Post(':provider/sync')
  @HttpCode(202)
  @UseGuards(ThrottlerGuard)
  async sync(@Req() request: Request, @Param('provider', provider) id: SyncedSource) {
    await this.connections.requestSync(await this.userId(request), id);
  }

  @Post(':provider/disconnect')
  @HttpCode(204)
  async disconnect(@Req() request: Request, @Param('provider', provider) id: SyncedSource) {
    await this.connections.disconnect(await this.userId(request), id);
  }

  private async userId(request: Request) {
    return (await this.auth.requireAccount(readSessionToken(request))).id;
  }
}
