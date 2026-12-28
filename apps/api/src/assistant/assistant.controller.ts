import { Body, Controller, Get, HttpCode, Inject, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { Validate } from '../auth/schemas.js';
import { readSessionToken } from '../auth/session-cookie.js';
import { AssistantService } from './assistant.service.js';
import {
  briefingSchema,
  explainSchema,
  planSchema,
  readSchema,
  reflectSchema,
  rememberSchema,
  type BriefingRequest,
  type ExplainInput,
  type PlanInput,
  type ReadInput,
  type ReflectInput,
} from './schemas.js';

@Controller('assistant')
export class AssistantController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(AssistantService) private readonly assistant: AssistantService,
  ) {}

  @Get()
  async status(@Req() request: Request) {
    await this.userId(request);
    return this.assistant.status();
  }

  @Post('coach/read')
  @HttpCode(200)
  async read(@Req() request: Request, @Body(new Validate(readSchema)) input: ReadInput) {
    return this.assistant.read(await this.userId(request), input);
  }

  @Post('coach/plan')
  @HttpCode(200)
  async plan(@Req() request: Request, @Body(new Validate(planSchema)) input: PlanInput) {
    return this.assistant.plan(await this.userId(request), input);
  }

  @Post('coach/explain')
  @HttpCode(200)
  async explain(@Req() request: Request, @Body(new Validate(explainSchema)) input: ExplainInput) {
    return this.assistant.explain(await this.userId(request), input);
  }

  @Post('briefing')
  @HttpCode(200)
  async briefing(
    @Req() request: Request,
    @Body(new Validate(briefingSchema)) input: BriefingRequest,
  ) {
    return this.assistant.briefing(await this.userId(request), input);
  }

  @Post('remember')
  @HttpCode(200)
  async remember(
    @Req() request: Request,
    @Body(new Validate(rememberSchema)) { entryId }: { entryId: string },
  ) {
    return this.assistant.remember(await this.userId(request), entryId);
  }

  @Post('reflect')
  @HttpCode(200)
  async reflect(@Req() request: Request, @Body(new Validate(reflectSchema)) input: ReflectInput) {
    return this.assistant.reflect(await this.userId(request), input);
  }

  private async userId(request: Request) {
    return (await this.auth.requireAccount(readSessionToken(request))).id;
  }
}
