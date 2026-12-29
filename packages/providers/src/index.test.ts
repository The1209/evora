import { Collector } from '@health/imports';
import type { HealthRecord, SyncedSource } from '@health/types';
import { createCipheriv } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { simulateProviders, TEST_ACCOUNT, TEST_CLIENT, TEST_KEY, type Call } from './fixtures';
import type { ProviderError } from './index';
import {
  authorizationUrl,
  createClient,
  exchangeCode,
  findProducts,
  PROVIDERS,
  renewTokens,
  type ActivityDetail,
  type Provider,
  type Tokens,
} from './index';
import { parseDuration, parseOffset } from './records';
import { decryptPayload, encryptPayload } from './renpho';

const DAY = '2026-12-20';

async function connect(provider: Provider, { fetch }: ReturnType<typeof simulateProviders>) {
  if (provider.auth.kind === 'api-key') return provider.auth.exchange(fetch, TEST_KEY);
  if (provider.auth.kind === 'password') return provider.auth.exchange(fetch, TEST_ACCOUNT);
  return exchangeCode(provider, provider.auth, fetch, TEST_CLIENT, {
    code: 'code-de-test',
    redirectUri: 'http://localhost:3000/api/connections/test/callback',
    codeVerifier: 'verification',
  });
}

/** Lit tout ce qu'un fournisseur simulé donne pour quelques jours, détails compris. */
async function sync(id: SyncedSource, intercept?: (call: Call) => Response | undefined) {
  const provider = PROVIDERS[id];
  const server = simulateProviders(intercept);
  let tokens: Tokens = await connect(provider, server);
  const credentials = {
    'api-key': { apiKey: TEST_KEY },
    password: TEST_ACCOUNT,
    oauth: TEST_CLIENT,
  }[provider.auth.kind];
  const client = createClient({
    fetch: server.fetch,
    baseUrl: provider.baseUrl,
    pacingMs: 0,
    unwrap: provider.unwrap,
    getHeaders: provider.headers && (() => provider.headers!(tokens)),
    getToken: async (isRefused) => {
      if (isRefused) tokens = await renewTokens(provider, server.fetch, credentials, tokens);
      return tokens.accessToken;
    },
  });
  await provider.register?.(client);
  const collector = new Collector();
  const details: ActivityDetail[] = [];
  for (const step of provider.steps) {
    const pending: { id: string; key: string }[] = [];
    await step.run({
      client,
      from: '2026-12-15',
      to: '2026-12-21',
      timeZone: 'Europe/Paris',
      accountId: tokens.accountId,
      collector,
      addDetail: (detail) => pending.push(detail),
    });
    for (const detail of pending) {
      const result = await provider.readDetail!(client, detail);
      if (result) details.push(result);
    }
  }
  expect([...collector.sources.keys()]).toEqual([id]);
  const records = [...collector.sources.get(id)!.values()];
  const of = <K extends HealthRecord['kind']>(kind: K) =>
    records.flatMap((record) =>
      record.kind === kind ? [record.data as Extract<HealthRecord, { kind: K }>['data']] : [],
    );
  return {
    ...server,
    details,
    daily: of('daily'),
    nights: of('night'),
    body: of('body'),
    sessions: of('activity'),
    nutrition: of('nutrition'),
  };
}

afterEach(() => vi.useRealTimers());

describe('lecture des services', () => {
  it('Garmin : suivi, sommeil, VFC, pesée et séance avec son tracé', async () => {
    const { daily, nights, body, sessions, details, calls } = await sync('garmin');
    // La veille n'a qu'un stress « non mesuré » (-1) : aucun jour n'est inventé.
    expect(daily).toEqual([
      {
        date: DAY,
        steps: 11_240,
        activeKcal: 655,
        restingKcal: 1820,
        restingHeartRate: 47,
        hrvMs: 68,
        stress: 24,
        bodyBatteryMax: 91,
        bodyBatteryMin: 18,
      },
    ]);
    expect(nights).toHaveLength(1);
    expect(nights[0]).toMatchObject({
      date: DAY,
      startAt: '2026-12-19T22:10:00.000Z',
      sourceScore: 84,
      minutes: { deep: 90, light: 250, rem: 100, asleep: 0, awake: 15 },
      respirationRate: 13.2,
      oxygenSaturation: 95,
      napMinutes: 20,
    });
    // Valeurs reçues en grammes.
    expect(body).toMatchObject([
      { measuredAt: `${DAY}T06:15:00.000Z`, weightKg: 74.2, muscleMassKg: 35.1, boneMassKg: 3.2 },
    ]);
    expect(sessions).toMatchObject([
      {
        externalId: '20261220T080000',
        sport: 'trail',
        title: 'Sortie longue',
        date: DAY,
        durationSeconds: 1800,
        activeKcal: 392,
        vo2Max: 52,
      },
    ]);
    expect(details[0]!.samples.length).toBeGreaterThan(100);
    expect(details[0]!.heartRateHistogram!.map(([rate]) => rate)).toEqual([130, 160]);
    // La clé ne sert qu'à obtenir le jeton.
    const withKey = calls.filter((call) => call.headers.get('authorization')?.includes(TEST_KEY));
    expect(withKey).toHaveLength(1);
  });

  it('Google Health : pesée avec masse grasse, sommeil sans la sieste, énergie de repos', async () => {
    const { daily, nights, body, sessions, nutrition, calls } = await sync('google-health');
    // Un aliment sans fibres ni sucres indiqués : leur total du jour reste inconnu.
    expect(nutrition).toEqual([
      { date: DAY, app: '', kcal: 467, protein: 22, carbs: 63, fat: 12, fiber: null, sugar: null },
    ]);
    expect(daily).toMatchObject([
      {
        date: DAY,
        steps: 8123,
        activeKcal: 500,
        restingKcal: 1800,
        restingHeartRate: 49,
        hrvMs: 55.5,
      },
    ]);
    expect(body).toMatchObject([{ date: DAY, weightKg: 74.3, bodyFatPercent: 17.2 }]);
    expect(nights).toHaveLength(1);
    expect(nights[0]).toMatchObject({
      date: DAY,
      minutes: { light: 180, deep: 90, rem: 80, awake: 10, asleep: 0 },
    });
    expect(nights[0]!.segments[1]).toEqual({
      stage: 'deep',
      startMinute: 180,
      durationMinutes: 90,
    });
    expect(sessions).toMatchObject([
      { sport: 'strength', title: 'Musculation', durationSeconds: 3600, averageHeartRate: 118 },
    ]);
    const filter = calls.find((call) => call.url.pathname.includes('/weight/'))!.url.searchParams;
    expect(filter.get('filter')).toBe(
      'weight.sample_time.civil_time >= "2026-12-15" AND weight.sample_time.civil_time < "2026-12-22"',
    );
  });

  it('Open Food Facts : écarte les fiches inutilisables et laisse absentes les valeurs absentes', async () => {
    const { fetch, calls } = simulateProviders();
    const expected = {
      id: 'off-3000000000017',
      name: 'Skyr nature, Marque de test',
      per100g: { kcal: 57, protein: 9.5, carbs: 3.6, fat: 0.5, fiber: null, sugar: 3.6 },
      portionGrams: 150,
    };
    expect(await findProducts(fetch, 'skyr (nature):*')).toEqual([expected]);
    // Les opérateurs de recherche du service ne sont pas transmis.
    expect(calls[0]!.url.searchParams.get('q')).toMatch(/^skyr\s+nature\s+$/);
    expect(await findProducts(fetch, '3000 0000 00017')).toEqual([expected]);
    expect(calls[1]!.url.pathname).toBe('/api/v2/product/3000000000017');
    expect(await findProducts(fetch, '3999999999999')).toEqual([]);
    const failing = (status: number) => () =>
      Promise.resolve(new Response('<html></html>', { status }));
    await expect(findProducts(failing(503), 'skyr')).rejects.toMatchObject({ code: 'unavailable' });
    await expect(findProducts(failing(429), 'skyr')).rejects.toMatchObject({
      code: 'rate_limited',
    });
  });

  it('Strava : séance et tracé, sans énergie inventée', async () => {
    const { sessions, details } = await sync('strava');
    expect(sessions).toMatchObject([
      { sport: 'ride', title: 'Sortie du midi', date: DAY, activeKcal: null, maxHeartRate: 168 },
    ]);
    expect(details[0]!.heartRateHistogram).toEqual([[140, 1790]]);
    expect(details[0]!.samples.at(-1)!.distanceMeters).toBeCloseTo(13_962);
  });

  it('WHOOP : toutes les pages, la récupération est datée du réveil', async () => {
    const { daily, nights, sessions } = await sync('whoop');
    expect(daily).toMatchObject([{ date: DAY, hrvMs: 71.5, restingHeartRate: 46, steps: 9050 }]);
    expect(nights).toMatchObject([
      { date: DAY, sourceScore: 88, awakenings: 4, oxygenSaturation: 96.1, minutes: { deep: 90 } },
    ]);
    expect(sessions[0]!.activeKcal).toBeCloseTo(400);
    expect(sessions).toMatchObject([{ sport: 'run', durationSeconds: 2700 }]);
  });

  it('Oura : phases de sommeil regroupées, repos exclu', async () => {
    const { daily, nights, sessions } = await sync('oura');
    expect(daily).toMatchObject([
      {
        date: DAY,
        steps: 7600,
        activeKcal: 420,
        restingKcal: 1930,
        hrvMs: 63,
        restingHeartRate: 45,
      },
    ]);
    expect(nights).toHaveLength(1);
    expect(nights[0]).toMatchObject({
      sourceScore: 82,
      minutes: { deep: 20, light: 25, rem: 10, awake: 5 },
      segments: [
        { stage: 'awake', startMinute: 0, durationMinutes: 5 },
        { stage: 'light', startMinute: 5, durationMinutes: 10 },
        { stage: 'deep', startMinute: 15, durationMinutes: 20 },
        { stage: 'light', startMinute: 35, durationMinutes: 10 },
        { stage: 'rem', startMinute: 45, durationMinutes: 15 },
      ],
    });
    expect(sessions).toMatchObject([{ sport: 'ride', title: 'Vélo', durationSeconds: 2400 }]);
  });

  it('Withings : composition corporelle, pesée ambiguë écartée', async () => {
    const { daily, nights, body, sessions } = await sync('withings');
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({ weightKg: 74.5, bodyFatPercent: 17.1, muscleMassKg: 58.5 });
    expect(body[0]!.waterPercent).toBeCloseTo(60);
    expect(daily).toMatchObject([{ steps: 6400, activeKcal: 380, restingKcal: 1830 }]);
    expect(nights).toMatchObject([{ date: DAY, sourceScore: 79, minutes: { deep: 90 } }]);
    expect(sessions).toMatchObject([{ sport: 'trail', distanceMeters: 9000 }]);
  });

  it('Polar : heure locale convertie, compte déjà enregistré accepté', async () => {
    const { daily, nights, sessions, details } = await sync('polar');
    expect(daily).toMatchObject([{ date: DAY, steps: 8823, restingKcal: 1800, hrvMs: 58 }]);
    expect(nights).toMatchObject([{ averageHeartRate: 50, minutes: { deep: 90, awake: 15 } }]);
    expect(sessions).toMatchObject([{ sport: 'trail', startAt: `${DAY}T08:00:00.000Z` }]);
    expect(details).toHaveLength(1);
  });

  it('RENPHO : toutes les pages, sans les proches ni les unités douteuses', async () => {
    const { body, calls } = await sync('renpho');
    expect(body).toHaveLength(52);
    expect(body[0]).toMatchObject({
      date: DAY,
      // À la minute, comme l'export CSV.
      measuredAt: `${DAY}T06:15:00.000Z`,
      weightKg: 75.4,
      bodyFatPercent: 18.2,
      waterPercent: 59.1,
      muscleMassKg: 58.6,
      boneMassKg: 3.1,
      visceralFat: 7,
    });
    expect(body[1]).toMatchObject({ weightKg: 75.4, muscleMassKg: null, boneMassKg: null });
    // Ni l'adresse ni le mot de passe ne circulent après la connexion.
    expect(calls.slice(1).some((call) => call.body.includes('login'))).toBe(false);
    expect(calls.every((call) => call.url.host === 'cloud.renpho.com')).toBe(true);
  });

  it('RENPHO : garde les longs identifiants exacts et signale une réponse illisible', () => {
    const { encryptData } = encryptPayload({ id: 1, texte: 'é' });
    expect(decryptPayload(encryptData)).toEqual({ id: 1, texte: 'é' });
    const long = createCipheriv('aes-128-ecb', 'ed*wijdi$h6fe3ew', null);
    const encrypted = Buffer.concat([long.update('{"id":5981614576857776001}'), long.final()]);
    expect(decryptPayload(encrypted.toString('base64'))).toEqual({ id: '5981614576857776001' });
    expect(() => decryptPayload('AAAA')).toThrow('unexpected');
  });

  it.each(Object.keys(PROVIDERS) as SyncedSource[])(
    '%s : une réponse vide ou inattendue ne donne aucune mesure',
    async (id) => {
      const provider = PROVIDERS[id];
      for (const body of [{}, [], [null], { data: 'texte', records: [1] }]) {
        const collector = new Collector();
        const wrapped =
          {
            withings: { status: 0, body },
            renpho: { code: 101, data: encryptPayload(body).encryptData },
          }[id as string] ?? body;
        const client = createClient({
          fetch: () => Promise.resolve(Response.json(wrapped)),
          baseUrl: provider.baseUrl,
          pacingMs: 0,
          unwrap: provider.unwrap,
          getToken: () => Promise.resolve('jeton'),
        });
        for (const step of provider.steps) {
          await step.run({
            client,
            from: DAY,
            to: DAY,
            timeZone: 'Europe/Paris',
            accountId: '42',
            collector,
            addDetail: () => expect.unreachable(),
          });
        }
        expect(collector.sources.size).toBe(0);
      }
    },
  );
});

describe('autorisation', () => {
  it('construit l’adresse, avec PKCE seulement là où il est documenté', () => {
    const request = { clientId: 'abc', redirectUri: 'http://localhost/retour', state: 'xyz' };
    const auth = PROVIDERS['google-health'].auth;
    if (auth.kind !== 'oauth') return expect.unreachable();
    const url = new URL(authorizationUrl(auth, { ...request, codeChallenge: 'empreinte' }));
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: 'code',
      client_id: 'abc',
      redirect_uri: 'http://localhost/retour',
      state: 'xyz',
      access_type: 'offline',
      code_challenge: 'empreinte',
      code_challenge_method: 'S256',
    });
  });

  it('renouvelle un jeton refusé une seule fois', async () => {
    let refusals = 0;
    const { daily, calls } = await sync('oura', ({ url }) => {
      if (url.pathname.endsWith('/daily_sleep') && refusals++ === 0) {
        return new Response('', { status: 401 });
      }
      return undefined;
    });
    expect(daily).toHaveLength(1);
    expect(calls.filter((call) => call.url.pathname === '/oauth/token')).toHaveLength(2);
    await expect(
      sync('oura', ({ url }) =>
        url.pathname.startsWith('/v2/') ? new Response('', { status: 401 }) : undefined,
      ),
    ).rejects.toMatchObject({ code: 'expired' });
  });

  it('distingue identifiants refusés, quota atteint et panne', async () => {
    const codeFor = async (id: SyncedSource, response: () => Response) => {
      const server = simulateProviders(response);
      return connect(PROVIDERS[id], server).then(
        () => null,
        (error: unknown) => (error as ProviderError).code,
      );
    };
    const status = (value: number) => () => new Response('', { status: value });
    expect(await codeFor('garmin', status(401))).toBe('invalid_credentials');
    expect(await codeFor('garmin', status(503))).toBe('unavailable');
    expect(await codeFor('garmin', status(429))).toBe('rate_limited');
    expect(await codeFor('garmin', () => new Response('<html>'))).toBe('unexpected');
    const answer = (body: object) => () => Response.json(body);
    expect(await codeFor('renpho', answer({ code: 104 }))).toBe('invalid_credentials');
    expect(await codeFor('renpho', status(403))).toBe('invalid_credentials');
    expect(await codeFor('renpho', status(503))).toBe('unavailable');
    expect(await codeFor('renpho', status(429))).toBe('rate_limited');
    expect(await codeFor('renpho', answer({ code: 429 }))).toBe('rate_limited');
    expect(await codeFor('renpho', answer({ code: -114 }))).toBe('unexpected');
    expect(await codeFor('strava', status(400))).toBe('invalid_credentials');
    expect(await codeFor('strava', status(429))).toBe('rate_limited');
    expect(await codeFor('strava', status(500))).toBe('unavailable');
    expect(await codeFor('strava', () => Response.json({}))).toBe('unexpected');
    // Withings signale ses erreurs dans une réponse 200.
    expect(await codeFor('withings', () => Response.json({ status: 503 }))).toBe(
      'invalid_credentials',
    );
    expect(await codeFor('withings', () => Response.json({ status: 601 }))).toBe('rate_limited');
  });

  it('une clé Garmin révoquée demande une nouvelle connexion', async () => {
    const { fetch } = simulateProviders(() => new Response('', { status: 401 }));
    const tokens = { accessToken: 'a', refreshToken: null, expiresAt: 0 };
    const renew = (credentials: Parameters<typeof renewTokens>[2], id: SyncedSource) =>
      renewTokens(PROVIDERS[id], fetch, credentials, tokens);
    await expect(renew({ apiKey: 'x' }, 'garmin')).rejects.toMatchObject({ code: 'expired' });
    await expect(renew(TEST_CLIENT, 'garmin')).rejects.toMatchObject({ code: 'expired' });
    await expect(renew(TEST_CLIENT, 'strava')).rejects.toMatchObject({ code: 'expired' });
  });

  it('révoque l’accès chez les fournisseurs qui le permettent', async () => {
    const tokens = { accessToken: 'a', refreshToken: 'r', expiresAt: null, accountId: '12' };
    for (const provider of Object.values(PROVIDERS)) {
      const { fetch, calls } = simulateProviders();
      await provider.revoke?.(fetch, TEST_CLIENT, tokens);
      expect(calls.length).toBe(provider.revoke ? 1 : 0);
    }
  });
});

describe('appels', () => {
  const clientFor = (respond: () => Response | Promise<Response>, signal?: AbortSignal) =>
    createClient({
      fetch: async () => respond(),
      baseUrl: 'https://service.test',
      pacingMs: 0,
      signal,
      getToken: () => Promise.resolve('jeton'),
    });
  const codeOf = (respond: () => Response | Promise<Response>) =>
    clientFor(respond)
      .json('/')
      .then(
        () => null,
        (error: ProviderError) => error,
      );

  it('traduit les réponses en erreurs connues', async () => {
    expect(await codeOf(() => new Response('', { status: 403 }))).toMatchObject({
      code: 'forbidden',
    });
    expect(await codeOf(() => new Response('', { status: 502 }))).toMatchObject({
      code: 'unavailable',
    });
    expect(await codeOf(() => new Response('', { status: 400 }))).toMatchObject({
      code: 'unexpected',
    });
    expect(await codeOf(() => new Response('{'))).toMatchObject({ code: 'unexpected' });
    expect(await codeOf(() => Promise.reject(new TypeError('réseau')))).toMatchObject({
      code: 'unavailable',
    });
    expect(await clientFor(() => new Response(null, { status: 204 })).json('/')).toBeNull();
    expect(await clientFor(() => new Response('', { status: 404 })).bytes('/')).toBeNull();
    const headers = { 'content-length': '99999999' };
    expect(await codeOf(() => new Response('{}', { headers }))).toMatchObject({
      code: 'unexpected',
    });
  });

  it('respecte le délai demandé par le service, sans dépasser un jour', async () => {
    const limited = (value?: string) =>
      codeOf(
        () => new Response('', { status: 429, headers: value ? { 'retry-after': value } : {} }),
      );
    expect(await limited('90')).toMatchObject({ code: 'rate_limited', retryAfterSeconds: 90 });
    expect(await limited('9999999')).toMatchObject({ retryAfterSeconds: 86_400 });
    expect(await limited()).toMatchObject({ retryAfterSeconds: 900 });
    vi.useFakeTimers({ now: new Date('2026-12-20T10:00:00Z'), toFake: ['Date'] });
    expect(await limited('Sun, 20 Dec 2026 10:05:00 GMT')).toMatchObject({
      retryAfterSeconds: 300,
    });
  });

  it('s’arrête dès que la connexion est interrompue', async () => {
    const abort = new AbortController();
    abort.abort();
    const client = clientFor(() => expect.unreachable(), abort.signal);
    await expect(client.json('/')).rejects.toMatchObject({ name: 'AbortError' });
  });
});

it('lit les décalages horaires et les durées', () => {
  expect(['+01:00', '-0530', 'Z', null].map(parseOffset)).toEqual([3600, -19_800, 0, 0]);
  expect(['PT2H44M', 'PT4S', 'PT1.5M', 'P1D', undefined].map(parseDuration)).toEqual([
    9840,
    4,
    90,
    null,
    null,
  ]);
});
