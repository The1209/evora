import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  enforcePlan,
  explainDay,
  FORMS,
  HELP_MESSAGE,
  isAcceptable,
  hasNumber,
  isFaithful,
  isInDanger,
  notYetRemembered,
  PLAN_DAYS,
  planByRules,
  readForm,
  recallMemories,
  selectMemory,
  type Choice,
  type CoachAdvice,
  type PlannedDay,
} from '@health/evolution';
import type { z } from 'zod';
import type { ApiConfig } from '../config.js';
import { EntriesService } from '../entries/entries.service.js';
import { API_CONFIG } from '../prisma.service.js';
import { askModel, installedModels, ModelError } from './model.js';
import {
  briefingPrompt,
  explainPrompt,
  ownWords,
  pastSentences,
  planPrompt,
  PREPARED,
  readPrompt,
  reflectPrompt,
  rememberPrompt,
  splitSentences,
  type Section,
} from './prompts.js';
import type {
  BriefingRequest,
  ExplainInput,
  PlanInput,
  ReadInput,
  ReflectInput,
} from './schemas.js';

const formatDate = (day: string) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T12:00:00Z`),
  );

/** L'IA propose ; des règles vérifient chaque réponse avant qu'elle atteigne l'écran. */
@Injectable()
export class AssistantService {
  private readonly busy = new Set<string>();

  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(EntriesService) private readonly entries: EntriesService,
  ) {}

  /** `missing` : le serveur répond, mais le modèle choisi n'y est pas installé. */
  async status() {
    const { assistant } = this.config;
    if (!assistant) return { status: 'disabled', model: null };
    const models = await installedModels(assistant.url, this.fetch);
    const { model } = assistant;
    const isInstalled = models?.some((name) => name === model || name === `${model}:latest`);
    return { status: !models ? 'unreachable' : isInstalled ? 'ready' : 'missing', model };
  }

  /** Étape 1 : lecture de la forme. Le niveau vient des règles, le modèle le met en mots. */
  async read(userId: string, { situation }: ReadInput) {
    const { form, reasons } = readForm(situation);
    const { summary } = await this.ask(userId, readPrompt(situation));
    const isSafe = isAcceptable(summary) && !hasNumber(summary);
    return { summary: isSafe ? summary : `${FORMS[form]}. ${reasons.slice(0, 2).join('. ')}.` };
  }

  /** Étape 2 : choix des séances, aussitôt ramenés dans les limites de prudence. */
  async plan(userId: string, { situation, summary }: PlanInput) {
    const answer = await this.ask(userId, planPrompt(situation, summary));
    const choices = Array.from({ length: PLAN_DAYS }, (_, i) => answer[`jour${i + 1}`] as Choice);
    const plan = enforcePlan(situation, choices);
    const base = planByRules(situation);
    const sessions = (days: PlannedDay[]) => days.filter(({ choice }) => choice !== 'rest').length;
    // Un petit modèle oublie parfois des séances : le programme de base est alors préférable.
    const kept = sessions(plan) < sessions(base) ? base : plan;
    return { choices: kept.map(({ choice }) => choice) };
  }

  /** Étape 3 : raisons, jour par jour. Une explication douteuse est remplacée par celle des règles. */
  async explain(
    userId: string,
    { situation, summary, choices }: ExplainInput,
  ): Promise<CoachAdvice> {
    const plan = enforcePlan(situation, choices);
    const answer = await this.ask(userId, explainPrompt(situation, summary, plan));
    return {
      date: situation.today,
      model: this.config.assistant!.model,
      summary,
      days: plan.map((day, index) => {
        const raw = answer[`jour${index + 1}`] ?? '';
        const why = raw.charAt(0).toUpperCase() + raw.slice(1);
        const isFromModel = why !== '' && isAcceptable(why) && !hasNumber(why);
        return { ...day, why: isFromModel ? why : explainDay(day, situation), isFromModel };
      }),
    };
  }

  /** Récapitulatif du moment. Un texte infidèle est redemandé une fois, puis remplacé par les règles. */
  async briefing(userId: string, { moment, facts }: BriefingRequest) {
    const { model } = this.config.assistant ?? {};
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const text = (await this.ask(userId, briefingPrompt(moment, facts))).texte.trim();
      if (isAcceptable(text) && !hasNumber(text) && isFaithful(text, facts)) return { model, text };
    }
    return { model: null, text: facts.join(' ') };
  }

  /** Phrases importantes d'un écrit partagé, mot pour mot. Le navigateur les enregistre dans la mémoire. */
  async remember(userId: string, entryId: string) {
    const entries = (await this.entries.list(userId)).map(({ entry }) => entry);
    const entry = entries.find(({ id }) => id === entryId);
    if (!entry?.isShared) throw new NotFoundException({ code: 'not_shared' });
    const own = ownWords(entry);
    const sentences = notYetRemembered(entries, splitSentences(own, 40).slice(-14)).filter(
      (sentence) => !sentence.endsWith('?'),
    );
    if (isInDanger(own) || !sentences.length) return { memories: [] };
    const topics = await this.ask(`${userId}:memory`, rememberPrompt(sentences));
    return {
      memories: sentences.flatMap((text, index) => {
        const about = topics[`p${index + 1}`]!;
        return about === 'rien' ? [] : [{ text, about }];
      }),
    };
  }

  async reflect(userId: string, { entryId, approach, message }: ReflectInput) {
    const entries = (await this.entries.list(userId)).map(({ entry }) => entry);
    const entry = entries.find(({ id }) => id === entryId);
    // Non partagé et inexistant donnent la même réponse : l'assistant ne lit que ce qui lui est ouvert.
    if (!entry?.isShared) throw new NotFoundException({ code: 'not_shared' });
    const own = `${ownWords(entry)}\n${message}`;
    if (isInDanger(own)) return { text: HELP_MESSAGE, isHelp: true, readIds: [] };
    const memory = selectMemory(entries, own, {
      excludeId: entry.id,
      limit: approach === 'evolution' ? 8 : 3,
    });
    const sentences = splitSentences(`${ownWords(entry)}\n${message}`);
    const past = pastSentences(memory);
    if (!sentences.length) throw new BadRequestException({ code: 'too_short' });
    if (approach === 'evolution' && !past.length) {
      throw new BadRequestException({ code: 'no_memory' });
    }
    const { prompt, render } = reflectPrompt(approach, entry, message, sentences, past);
    let sections: Section[] = [];
    // Une seconde chance, puis des questions rédigées à la main : jamais une réponse douteuse.
    for (let attempt = 0; attempt < 2 && !sections.length; attempt += 1) {
      sections = render(await this.ask(userId, prompt)).filter(({ items }) => items.length);
    }
    // Le rappel vient des règles : un souvenir proche est toujours cité, daté et mot pour mot.
    const recalled = approach === 'evolution' ? [] : recallMemories(entries, own, entry.id);
    const recall = {
      title: 'À rapprocher de ce que vous m’avez dit',
      items: recalled.map(({ date, text }) => `Le ${formatDate(date)} : « ${text} »`),
    };
    const text = [
      ...(sections.length ? sections : [PREPARED]),
      ...(recalled.length ? [recall] : []),
    ]
      .map(({ title, items }) => `${title}\n${items.map((item) => `- ${item}`).join('\n')}`)
      .join('\n\n');
    return { text, isHelp: false, readIds: memory.map(({ id }) => id) };
  }

  private get fetch() {
    return this.config.fetch ?? globalThis.fetch;
  }

  /** Une demande à la fois par compte : le modèle partage la machine avec le reste. */
  private async ask<T>(
    userId: string,
    prompt: { system: string; user: string; schema: z.ZodType<T> },
  ): Promise<T> {
    const { assistant } = this.config;
    if (!assistant) throw new HttpException({ code: 'assistant_disabled' }, 503);
    if (this.busy.has(userId)) throw new HttpException({ code: 'assistant_busy' }, 409);
    this.busy.add(userId);
    try {
      return await askModel({ ...assistant, fetch: this.fetch }, prompt);
    } catch (error) {
      if (!(error instanceof ModelError)) throw error;
      // Le détail peut citer un texte personnel : il ne part ni au navigateur ni dans les journaux.
      throw new HttpException({ code: 'model_failed' }, 502);
    } finally {
      this.busy.delete(userId);
    }
  }
}
