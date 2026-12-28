import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { Validate } from '../auth/schemas.js';
import { readSessionToken } from '../auth/session-cookie.js';
import { ConnectionsService } from '../connections/connections.service.js';
import { providerSchema } from '../connections/schemas.js';
import { DataService } from './data.service.js';
import {
  deleteSourceSchema,
  importSchema,
  recordsSchema,
  stateSchema,
  type DeleteSourceInput,
  type ImportInput,
  type RecordsInput,
  type StateInput,
} from './schemas.js';

@Controller('data')
export class DataController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(DataService) private readonly data: DataService,
    @Inject(ConnectionsService) private readonly connections: ConnectionsService,
  ) {}

  @Get()
  async readAll(@Req() request: Request) {
    return this.data.readAll(await this.userId(request));
  }

  @Get('samples/:source/:key')
  async readSamples(
    @Req() request: Request,
    @Param('source') source: string,
    @Param('key') key: string,
  ) {
    return this.data.readSamples(await this.userId(request), source, key);
  }

  @Post('records')
  @HttpCode(204)
  async writeRecords(
    @Req() request: Request,
    @Body(new Validate(recordsSchema)) input: RecordsInput,
  ) {
    await this.data.writeRecords(await this.userId(request), input);
  }

  @Post('imports')
  @HttpCode(204)
  async recordImport(
    @Req() request: Request,
    @Body(new Validate(importSchema)) input: ImportInput,
  ) {
    await this.data.recordImport(await this.userId(request), input);
  }

  @Post('delete-source')
  @HttpCode(204)
  async deleteSource(
    @Req() request: Request,
    @Body(new Validate(deleteSourceSchema)) { source }: DeleteSourceInput,
  ) {
    const userId = await this.userId(request);
    // Une source encore connectée ramènerait aussitôt ce qui vient d'être effacé.
    const provider = providerSchema.safeParse(source);
    if (provider.success) await this.connections.disconnect(userId, provider.data);
    await this.data.deleteSource(userId, source);
  }

  @Put('state')
  async writeState(@Req() request: Request, @Body(new Validate(stateSchema)) input: StateInput) {
    return this.data.writeState(await this.userId(request), input);
  }

  private async userId(request: Request) {
    return (await this.auth.requireAccount(readSessionToken(request))).id;
  }
}
