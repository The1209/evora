import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { Validate } from '../auth/schemas.js';
import { readSessionToken } from '../auth/session-cookie.js';
import { EntriesService } from './entries.service.js';
import { entryIdSchema, saveEntrySchema, type SaveEntryInput } from './schemas.js';

const entryId = new Validate(entryIdSchema);

@Controller('entries')
export class EntriesController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(EntriesService) private readonly entries: EntriesService,
  ) {}

  @Get()
  async list(@Req() request: Request) {
    return this.entries.list(await this.userId(request));
  }

  @Put(':id')
  async save(
    @Req() request: Request,
    @Param('id', entryId) id: string,
    @Body(new Validate(saveEntrySchema)) input: SaveEntryInput,
  ) {
    if (input.entry.id !== id) {
      throw new BadRequestException({ code: 'invalid_input', fields: ['id'] });
    }
    return this.entries.save(await this.userId(request), input);
  }

  @Post('delete-all')
  @HttpCode(204)
  async deleteAll(@Req() request: Request) {
    await this.entries.deleteAll(await this.userId(request));
  }

  @Post(':id/delete')
  @HttpCode(204)
  async delete(@Req() request: Request, @Param('id', entryId) id: string) {
    await this.entries.delete(await this.userId(request), id);
  }

  private async userId(request: Request) {
    return (await this.auth.requireAccount(readSessionToken(request))).id;
  }
}
