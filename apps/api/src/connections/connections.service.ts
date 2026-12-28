import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { addDays, dayKeyInTimeZone } from '@health/analytics';
import { Collector } from '@health/imports';
import {
  authorizationUrl,
  createClient,
  exchangeCode,
  PROVIDERS,
  ProviderError,
  renewTokens,
  type Credentials,
  type PendingDetail,
  type Provider,
  type ProviderClient,
  type Tokens,
} from '@health/providers';
import type { DayKey, HealthRecord, SyncedSource } from '@health/types';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { ApiConfig } from '../config.js';
import { DataService } from '../data/data.service.js';
import { recordSchema } from '../data/schemas.js';
import type { Prisma, ProviderConnection } from '../generated/prisma/client.js';
import { API_CONFIG, PrismaService } from '../prisma.service.js';
import type { ConnectInput } from './schemas.js';
import { decryptSecret, encryptSecret } from './secrets.js';

const SYNC_INTERVAL_MINUTES = 60;
const SCHEDULER_INTERVAL_MS = 60_000;
/** Une montre ou une balance envoie parfois ses mesures plusieurs jours après. */
const OVERLAP_DAYS = 7;
const AUTHORIZATION_MS = 15 * 60_000;
const MAX_BATCH_RECORDS = 1000;

interface Secret {
  credentials: Credentials;
  tokens?: Tokens;
  /** Autorisation OAuth en attente du retour de l'utilisateur. */
  pending?: { stateHash: string; codeVerifier: string; redirectUri: string; expiresAt: number };
}

/** Avancement, repris là où il s'est arrêté après une coupure ou un quota atteint. */
interface SyncState {
  timeZone: string;
  /** Dernier jour entièrement reçu, par étape. */
  progress: Record<string, DayKey>;
  /** Étapes en échec lors de la dernière synchronisation. */
  failures: Record<string, string>;
  details: PendingDetail[];
}

const sha256 = (value: string) => createHash('sha256').update(value).digest();
const contextOf = (userId: string, provider: string) => `${userId}:${provider}`;
const codeOf = (error: unknown) => (error instanceof ProviderError ? error.code : 'unexpected');
/** Ces erreurs concernent toute la connexion : inutile d'essayer les étapes suivantes. */
const isBlocking = (error: unknown) =>
  !(error instanceof ProviderError) ||
  ['expired', 'rate_limited', 'session_taken'].includes(error.code);

@Injectable()
export class ConnectionsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Connexions');
  private readonly running = new Map<string, { abort: AbortController; done: Promise<void> }>();
  private timer?: NodeJS.Timeout;
  private isChecking = false;

  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(DataService) private readonly data: DataService,
  ) {}

  onApplicationBootstrap() {
    if (!this.config.secretsKey) return;
    this.timer = setInterval(() => void this.syncDue(), SCHEDULER_INTERVAL_MS);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await Promise.all([...this.running.keys()].map((key) => this.stop(key)));
  }

  async list(userId: string) {
    const rows = await this.prisma.providerConnection.findMany({
      where: { userId, status: { not: 'authorizing' } },
    });
    return {
      isAvailable: this.config.secretsKey !== null,
      redirectBase: this.redirectBase(),
      connections: rows.map((row) => {
        const { failures, details } = row.sync as unknown as SyncState;
        const { steps } = PROVIDERS[row.provider as SyncedSource];
        return {
          source: row.provider,
          status: row.status,
          error: row.error,
          failures: steps.flatMap(({ id, label }) =>
            failures[id] ? [{ label, code: failures[id] }] : [],
          ),
          remainingDetails: details.length,
          lastSyncAt: row.lastSyncAt,
          nextSyncAt: row.nextSyncAt,
          isSyncing: this.running.has(contextOf(userId, row.provider)),
        };
      }),
    };
  }

  /** Clé personnelle : vérifiée aussitôt. OAuth : renvoie l'adresse d'autorisation du fournisseur. */
  async connect(userId: string, id: SyncedSource, { timeZone, ...credentials }: ConnectInput) {
    const provider = PROVIDERS[id];
    const { auth } = provider;
    this.requireKey();
    if (auth.kind !== 'oauth') {
      const tokens = await this.reject(() => {
        if (auth.kind === 'api-key' && 'apiKey' in credentials) {
          return auth.exchange(this.fetch, credentials.apiKey);
        }
        if (auth.kind === 'password' && 'password' in credentials) {
          return auth.exchange(this.fetch, credentials);
        }
        throw new BadRequestException({ code: 'invalid_input' });
      });
      await this.activate(userId, id, { credentials, tokens }, timeZone);
      return { authorizeUrl: null };
    }
    if (!('clientId' in credentials)) throw new BadRequestException({ code: 'invalid_input' });
    const state = randomBytes(32).toString('base64url');
    const codeVerifier = randomBytes(48).toString('base64url');
    const redirectUri = `${this.redirectBase()}/${id}/callback`;
    const secret: Secret = {
      credentials,
      pending: {
        stateHash: sha256(state).toString('base64'),
        codeVerifier,
        redirectUri,
        expiresAt: Date.now() + AUTHORIZATION_MS,
      },
    };
    await this.stop(contextOf(userId, id));
    const values = {
      status: 'authorizing',
      secret: this.encrypt(userId, id, secret),
      nextSyncAt: null,
      error: null,
    };
    const existing = await this.find(userId, id);
    const sync = {
      ...((existing?.sync as object | undefined) ?? this.newState(timeZone)),
      timeZone,
    };
    await this.prisma.providerConnection.upsert({
      where: { userId_provider: { userId, provider: id } },
      create: { userId, provider: id, ...values, sync: sync as Prisma.InputJsonObject },
      update: { ...values, sync: sync as Prisma.InputJsonObject },
    });
    return {
      authorizeUrl: authorizationUrl(auth, {
        clientId: credentials.clientId,
        redirectUri,
        state,
        ...(auth.usesPkce && { codeChallenge: sha256(codeVerifier).toString('base64url') }),
      }),
    };
  }

  /** Retour du fournisseur. Renvoie `null` si la connexion est établie, sinon un code d'erreur. */
  async finishAuthorization(
    userId: string,
    id: SyncedSource,
    query: { code?: string; state?: string; error?: string },
  ): Promise<string | null> {
    const row = await this.find(userId, id);
    const provider = PROVIDERS[id];
    if (!row || row.status !== 'authorizing' || provider.auth.kind !== 'oauth') return 'no_request';
    const secret = this.decrypt(row);
    const { pending, credentials } = secret ?? {};
    if (!pending || !credentials || !('clientId' in credentials)) return 'no_request';
    const isExpected = timingSafeEqual(
      sha256(query.state ?? ''),
      Buffer.from(pending.stateHash, 'base64'),
    );
    if (!isExpected || pending.expiresAt < Date.now()) return 'invalid_state';
    if (!query.code) {
      return query.error === 'access_denied' ? 'access_denied' : 'invalid_credentials';
    }
    try {
      const tokens = await exchangeCode(provider, provider.auth, this.fetch, credentials, {
        code: query.code,
        redirectUri: pending.redirectUri,
        codeVerifier: pending.codeVerifier,
      });
      await provider.register?.(
        createClient({
          fetch: this.fetch,
          baseUrl: provider.baseUrl,
          pacingMs: 0,
          getToken: () => Promise.resolve(tokens.accessToken),
        }),
      );
      const { timeZone } = row.sync as unknown as SyncState;
      await this.activate(userId, id, { credentials, tokens }, timeZone);
      return null;
    } catch (error) {
      this.report(id, error);
      return codeOf(error);
    }
  }

  async requestSync(userId: string, id: SyncedSource) {
    const row = await this.find(userId, id);
    if (row?.status !== 'active') throw new NotFoundException({ code: 'not_connected' });
    this.start(row, true);
  }

  /** Oublie les identifiants et révoque l'accès si le fournisseur le permet. Les mesures restent. */
  async disconnect(userId: string, id: SyncedSource) {
    await this.stop(contextOf(userId, id));
    const row = await this.find(userId, id);
    if (!row) return;
    await this.prisma.providerConnection.deleteMany({ where: { userId, provider: id } });
    // Garde la date de dernière mise à jour des mesures conservées.
    if (row.lastSyncAt) {
      await this.data.recordImport(userId, { source: id, fileName: 'Synchronisation' });
    }
    const secret = this.decrypt(row);
    if (!secret?.tokens) return;
    try {
      await PROVIDERS[id].revoke?.(this.fetch, secret.credentials, secret.tokens);
    } catch (error) {
      this.report(id, error);
    }
  }

  /** Une à la fois : la limite de mémoire et de quota prime sur la rapidité. */
  async syncDue() {
    if (this.isChecking) return;
    this.isChecking = true;
    try {
      const due = await this.prisma.providerConnection.findMany({
        where: { status: 'active', nextSyncAt: { lte: new Date() } },
        orderBy: { nextSyncAt: 'asc' },
      });
      for (const row of due) await this.start(row);
    } catch {
      this.logger.warn('Vérification des synchronisations impossible');
    } finally {
      this.isChecking = false;
    }
  }

  private get fetch() {
    return this.config.fetch ?? fetch;
  }

  private redirectBase() {
    return `${this.config.webOrigins[0]}/api/connections`;
  }

  private requireKey(): Buffer {
    if (!this.config.secretsKey) {
      throw new ServiceUnavailableException({ code: 'connections_unavailable' });
    }
    return this.config.secretsKey;
  }

  private encrypt(userId: string, provider: string, secret: Secret) {
    return encryptSecret(this.requireKey(), contextOf(userId, provider), secret);
  }

  /** `null` si la clé de chiffrement a changé : l'utilisateur doit se reconnecter. */
  private decrypt(row: ProviderConnection): Secret | null {
    try {
      return decryptSecret(this.requireKey(), contextOf(row.userId, row.provider), row.secret);
    } catch {
      return null;
    }
  }

  private find(userId: string, provider: string) {
    return this.prisma.providerConnection.findUnique({
      where: { userId_provider: { userId, provider } },
    });
  }

  private newState = (timeZone: string): SyncState => ({
    timeZone,
    progress: {},
    failures: {},
    details: [],
  });

  private async activate(userId: string, id: SyncedSource, secret: Secret, timeZone: string) {
    await this.stop(contextOf(userId, id));
    const existing = await this.find(userId, id);
    // Une reconnexion reprend l'avancement au lieu de tout retélécharger.
    const sync = {
      ...((existing?.sync as object | undefined) ?? this.newState(timeZone)),
      timeZone,
    } as Prisma.InputJsonObject;
    const values = {
      status: 'active',
      secret: this.encrypt(userId, id, secret),
      sync,
      error: null,
      nextSyncAt: new Date(),
    };
    const row = await this.prisma.providerConnection.upsert({
      where: { userId_provider: { userId, provider: id } },
      create: { userId, provider: id, ...values },
      update: values,
    });
    this.start(row);
  }

  /** Traduit un refus du fournisseur en réponse claire, sans relayer son contenu. */
  private async reject<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      const code = codeOf(error);
      if (code === 'invalid_credentials') throw new BadRequestException({ code });
      throw new BadGatewayException({ code: `provider_${code}` });
    }
  }

  private report(provider: string, error: unknown) {
    this.logger.warn(`${provider} : ${codeOf(error)}`);
    // Une erreur de programmation doit rester visible ; un message de fournisseur ne contient rien.
    if (!(error instanceof ProviderError))
      this.logger.error(error instanceof Error ? error.stack : '');
  }

  private async stop(key: string) {
    const current = this.running.get(key);
    current?.abort.abort();
    await current?.done;
  }

  private start(row: ProviderConnection, isManual = false): Promise<void> {
    const key = contextOf(row.userId, row.provider);
    const current = this.running.get(key);
    if (current) return current.done;
    const abort = new AbortController();
    const done = this.run(row, abort.signal, isManual)
      .catch((error: unknown) => {
        if (!abort.signal.aborted) this.report(row.provider, error);
      })
      .finally(() => this.running.delete(key));
    this.running.set(key, { abort, done });
    return done;
  }

  private async run(row: ProviderConnection, signal: AbortSignal, isManual: boolean) {
    const { userId } = row;
    const provider = PROVIDERS[row.provider as SyncedSource];
    const where = { userId_provider: { userId, provider: row.provider } };
    const secret = this.decrypt(row);
    if (!secret?.tokens) {
      await this.prisma.providerConnection.update({
        where,
        data: { status: 'expired', error: 'expired', nextSyncAt: null },
      });
      return;
    }
    let tokens = secret.tokens;
    const state = row.sync as unknown as SyncState;
    const saveState = () =>
      this.prisma.providerConnection.update({
        where,
        data: { sync: state as unknown as Prisma.InputJsonObject },
      });
    const client = createClient({
      fetch: this.fetch,
      baseUrl: provider.baseUrl,
      // Les services simulés n'ont pas de quota.
      pacingMs: this.config.fetch ? 0 : provider.pacingMs,
      signal,
      unwrap: provider.unwrap,
      getHeaders: provider.headers && (() => provider.headers!(tokens)),
      getToken: async (isRefused) => {
        const isStale = tokens.expiresAt !== null && tokens.expiresAt < Date.now() + 60_000;
        if (isRefused || isStale) {
          // Rouvrir la session déconnecterait le téléphone : seulement si l'utilisateur le demande.
          if (provider.auth.kind === 'password' && !isManual) {
            throw new ProviderError('session_taken');
          }
          tokens = await renewTokens(provider, this.fetch, secret.credentials, tokens);
          // Enregistré aussitôt : l'ancien jeton de renouvellement ne sert souvent qu'une fois.
          await this.prisma.providerConnection.update({
            where,
            data: {
              secret: this.encrypt(userId, row.provider, {
                credentials: secret.credentials,
                tokens,
              }),
            },
          });
        }
        return tokens.accessToken;
      },
    });
    let failure: unknown = null;
    try {
      state.failures = {};
      await this.runSteps(userId, provider, client, state, saveState, tokens.accountId);
      await saveState();
      // Les synthèses sont déjà lisibles : l'interface les affiche pendant que les tracés arrivent.
      await this.prisma.providerConnection.update({ where, data: { lastSyncAt: new Date() } });
      await this.readDetails(userId, provider, client, state, saveState);
    } catch (error) {
      if (signal.aborted) return;
      failure = error;
      this.report(row.provider, error);
    }
    const failures = Object.values(state.failures);
    const code = failure
      ? codeOf(failure)
      : failures.length === provider.steps.length
        ? failures[0]!
        : null;
    const retryAfter = failure instanceof ProviderError ? failure.retryAfterSeconds : null;
    await this.prisma.providerConnection.update({
      where,
      data: {
        sync: state as unknown as Prisma.InputJsonObject,
        status: code === 'expired' ? 'expired' : 'active',
        error: code,
        nextSyncAt:
          code === 'expired' || code === 'session_taken'
            ? null
            : new Date(
                Date.now() +
                  (retryAfter
                    ? retryAfter * 1000
                    : (provider.syncIntervalMinutes ?? SYNC_INTERVAL_MINUTES) * 60_000),
              ),
        ...(!code && { lastSyncAt: new Date() }),
      },
    });
  }

  private async runSteps(
    userId: string,
    provider: Provider,
    client: ProviderClient,
    state: SyncState,
    saveState: () => Promise<unknown>,
    accountId?: string,
  ) {
    const { timeZone } = state;
    const today = dayKeyInTimeZone(new Date(), timeZone);
    for (const step of provider.steps) {
      const reached = state.progress[step.id];
      let from = reached ? addDays(reached, -OVERLAP_DAYS) : addDays(today, -provider.historyDays);
      try {
        while (from <= today) {
          const end = addDays(from, step.windowDays - 1);
          const to = end < today ? end : today;
          const collector = new Collector();
          const details: PendingDetail[] = [];
          await step.run({
            client,
            from,
            to,
            timeZone,
            accountId,
            collector,
            addDetail: (detail) => details.push(detail),
          });
          await this.save(userId, provider.id, collector);
          await this.addDetails(userId, provider, state, details);
          state.progress[step.id] = to;
          await saveState();
          from = addDays(to, 1);
        }
      } catch (error) {
        if (isBlocking(error)) throw error;
        state.failures[step.id] = codeOf(error);
        this.report(provider.id, error);
      }
    }
  }

  /** Retient les séances dont le tracé n'a pas encore été demandé, les plus récentes d'abord. */
  private async addDetails(
    userId: string,
    provider: Provider,
    state: SyncState,
    details: PendingDetail[],
  ) {
    if (!provider.readDetail || !details.length) return;
    const known = await this.prisma.healthRecord.findMany({
      where: {
        userId,
        source: provider.id,
        kind: 'samples',
        key: { in: details.map(({ key }) => key) },
      },
      select: { key: true },
    });
    const done = new Set([...known, ...state.details].map(({ key }) => key));
    state.details = [...details.filter(({ key }) => !done.has(key)), ...state.details].sort(
      (a, b) => b.key.localeCompare(a.key),
    );
  }

  private async readDetails(
    userId: string,
    provider: Provider,
    client: ProviderClient,
    state: SyncState,
    saveState: () => Promise<unknown>,
  ) {
    while (state.details.length) {
      const detail = state.details[0]!;
      let result: Awaited<ReturnType<NonNullable<Provider['readDetail']>>> = null;
      try {
        result = (await provider.readDetail?.(client, detail)) ?? null;
      } catch (error) {
        if (isBlocking(error) || codeOf(error) === 'unavailable') throw error;
        // Ce seul fichier est illisible : la séance garde ses totaux.
      }
      const { source, key } = { source: provider.id, key: detail.key };
      const activity = await this.prisma.healthRecord.findUnique({
        where: { userId_kind_source_key: { userId, kind: 'activity', source, key } },
        select: { data: true },
      });
      if (activity) {
        const collector = new Collector();
        const data = activity.data as unknown as Extract<
          HealthRecord,
          { kind: 'activity' }
        >['data'];
        if (result?.heartRateHistogram) {
          collector.add(source, {
            kind: 'activity',
            key,
            data: { ...data, heartRateHistogram: result.heartRateHistogram },
          });
        }
        // Un tracé vide marque la séance comme déjà demandée.
        collector.add(source, { kind: 'samples', key, data: result?.samples ?? [] });
        await this.save(userId, source, collector);
      }
      state.details.shift();
      await saveState();
    }
  }

  /** Le contenu d'un service externe n'est pas digne de confiance : une mesure non conforme est écartée. */
  private async save(userId: string, source: SyncedSource, collector: Collector) {
    const records = [...(collector.sources.get(source)?.values() ?? [])].flatMap((record) => {
      const result = recordSchema.safeParse(record);
      return result.success ? [result.data] : [];
    });
    for (let index = 0; index < records.length; index += MAX_BATCH_RECORDS) {
      await this.data.writeRecords(userId, {
        source,
        records: records.slice(index, index + MAX_BATCH_RECORDS),
      });
    }
  }
}
