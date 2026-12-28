import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  simulateProviders,
  TEST_ACCOUNT,
  TEST_CLIENT,
  TEST_KEY,
  type Call,
} from '../../../packages/providers/src/fixtures.ts';
import { loadSecretsKey } from '../src/config.js';
import { decryptSecret, encryptSecret } from '../src/connections/secrets.js';
import { connections, prisma, register, request, simulate } from './server.js';

const timeZone = 'Europe/Paris';
let server: ReturnType<typeof simulateProviders>;
const use = (intercept?: (call: Call) => Response | undefined) => {
  server = simulateProviders(intercept);
  simulate(server.fetch);
};

// Les réponses simulées décrivent le 20 décembre 2026.
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-21T09:00:00Z'), toFake: ['Date'] });
  use();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const list = async (cookie: string) =>
  (await request('GET', 'connections', undefined, cookie)).body.connections;
const connectGarmin = (cookie: string, apiKey = TEST_KEY) =>
  request('POST', 'connections/garmin', { timeZone, apiKey }, cookie);

async function settled(cookie: string) {
  for (;;) {
    const [connection] = await list(cookie);
    if (!connection?.isSyncing) return connection;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
const read = async (cookie: string) => (await request('GET', 'data', undefined, cookie)).body;

/** Suit le parcours OAuth comme le ferait le navigateur. */
async function authorize(cookie: string, provider: string) {
  const { body } = await request(
    'POST',
    `connections/${provider}`,
    { timeZone, ...TEST_CLIENT },
    cookie,
  );
  return new URL(body.authorizeUrl).searchParams;
}
const comeBack = (cookie: string, provider: string, query: Record<string, string>) =>
  request(
    'GET',
    `connections/${provider}/callback?${new URLSearchParams(query)}`,
    undefined,
    cookie,
    null,
  );

describe('clé personnelle', () => {
  it('se connecte, synchronise un an, puis seulement les jours récents', async () => {
    const { cookie } = await register();
    const connected = await connectGarmin(cookie);
    expect(connected.status).toBe(200);
    expect(connected.body).toEqual({ authorizeUrl: null });
    expect(await settled(cookie)).toMatchObject({
      source: 'garmin',
      status: 'active',
      error: null,
      failures: [],
      remainingDetails: 0,
    });
    const { records, syncs } = await read(cookie);
    const kinds = records.map((record: { kind: string }) => record.kind).sort();
    expect(kinds).toEqual(['activity', 'body', 'daily', 'night']);
    expect(syncs).toMatchObject([{ source: 'garmin' }]);
    const session = records.find((record: { kind: string }) => record.kind === 'activity');
    expect(session.data.heartRateHistogram).toHaveLength(2);
    const trace = await request('GET', `data/samples/garmin/${session.key}`, undefined, cookie);
    expect(trace.body.length).toBeGreaterThan(100);

    const days = (from = 0) =>
      server.calls
        .slice(from)
        .filter((call) => call.url.pathname.endsWith('/dailysummaries'))
        .map((call) => call.url.searchParams.get('startDate'));
    expect(days()[0]).toBe('2025-12-21');
    const before = server.calls.length;
    expect((await request('POST', 'connections/garmin/sync', {}, cookie)).status).toBe(202);
    await settled(cookie);
    expect(days(before)).toEqual(['2026-12-14']);
    // Le tracé déjà reçu n'est pas redemandé.
    expect(
      server.calls.filter((call) => call.url.pathname.includes('/download-service/')),
    ).toHaveLength(1);
  });

  it('refuse une mauvaise clé sans rien enregistrer', async () => {
    const { cookie } = await register();
    const refused = await connectGarmin(cookie, 'mauvaise-cle');
    expect(refused.status).toBe(400);
    expect(refused.body).toEqual({ code: 'invalid_credentials' });
    use(() => new Response('', { status: 503 }));
    expect((await connectGarmin(cookie)).body).toEqual({ code: 'provider_unavailable' });
    expect(await prisma.providerConnection.count()).toBe(0);
  });

  it('ne renvoie jamais la clé et ne l’enregistre que chiffrée', async () => {
    const { cookie } = await register();
    await connectGarmin(cookie);
    await settled(cookie);
    const response = await request('GET', 'connections', undefined, cookie);
    expect(JSON.stringify(response.body)).not.toMatch(/jeton-|cle-de-test/);
    const row = await prisma.providerConnection.findFirstOrThrow();
    expect(JSON.stringify(row)).not.toMatch(/jeton-|cle-de-test/);
    expect(Buffer.from(row.secret, 'base64').toString()).not.toContain(TEST_KEY);
  });

  it('une panne partielle n’empêche pas le reste et se rattrape ensuite', async () => {
    const { cookie } = await register();
    use(({ url }) =>
      url.pathname.startsWith('/hrv-service') ? new Response('', { status: 500 }) : undefined,
    );
    await connectGarmin(cookie);
    expect(await settled(cookie)).toMatchObject({
      status: 'active',
      error: null,
      failures: [{ label: 'Variabilité cardiaque', code: 'unavailable' }],
    });
    const hrv = async () =>
      (await read(cookie)).records.find((record: { kind: string }) => record.kind === 'daily').data
        .hrvMs;
    expect(await hrv()).toBeNull();
    use();
    await request('POST', 'connections/garmin/sync', {}, cookie);
    expect(await settled(cookie)).toMatchObject({ failures: [] });
    expect(await hrv()).toBe(68);
  });

  it('attend quand le quota est atteint, puis reprend où il en était', async () => {
    const { cookie } = await register();
    let downloads = 0;
    use(({ url }) => {
      if (!url.pathname.startsWith('/download-service')) return undefined;
      downloads += 1;
      return new Response('', { status: 429, headers: { 'retry-after': '600' } });
    });
    await connectGarmin(cookie);
    const limited = await settled(cookie);
    expect(limited).toMatchObject({ status: 'active', error: 'rate_limited', remainingDetails: 1 });
    expect(Date.parse(limited.nextSyncAt)).toBe(Date.parse('2026-12-21T09:10:00Z'));
    // Les synthèses sont déjà disponibles.
    expect((await read(cookie)).records).toHaveLength(4);
    use();
    await connections().syncDue();
    expect(server.calls).toHaveLength(0);
    vi.setSystemTime(new Date('2026-12-21T09:11:00Z'));
    await connections().syncDue();
    expect(downloads).toBe(1);
    expect(await settled(cookie)).toMatchObject({ error: null, remainingDetails: 0 });
  });

  it('une clé révoquée arrête la synchronisation et demande une reconnexion', async () => {
    const { cookie } = await register();
    await connectGarmin(cookie);
    await settled(cookie);
    use(() => new Response('', { status: 401 }));
    await request('POST', 'connections/garmin/sync', {}, cookie);
    expect(await settled(cookie)).toMatchObject({
      status: 'expired',
      error: 'expired',
      nextSyncAt: null,
    });
    expect((await request('POST', 'connections/garmin/sync', {}, cookie)).status).toBe(404);
    use();
    expect((await connectGarmin(cookie)).status).toBe(200);
    expect(await settled(cookie)).toMatchObject({ status: 'active', error: null });
  });

  it('écarte une mesure non conforme sans perdre les autres', async () => {
    const { cookie } = await register();
    use(({ url }) =>
      url.pathname.endsWith('/dailysummaries')
        ? Response.json({
            data: [
              { calendarDate: "2026-12-20'; DROP", movement: { steps: { value: 10 } } },
              { calendarDate: '2026-12-20', movement: { steps: { value: 9e12 } } },
              { calendarDate: '2026-12-18', movement: { steps: { value: 5000 } } },
            ],
          })
        : undefined,
    );
    await connectGarmin(cookie);
    await settled(cookie);
    const days = (await read(cookie)).records.filter(
      (record: { kind: string }) => record.kind === 'daily',
    );
    expect(days.map((record: { key: string }) => record.key).sort()).toEqual([
      '2026-12-18',
      '2026-12-20',
    ]);
    expect(days.some((day: { data: { steps: number } }) => day.data.steps > 5000)).toBe(false);
  });
});

describe('mot de passe (RENPHO, non officiel)', () => {
  const connectRenpho = (cookie: string, account = TEST_ACCOUNT) =>
    request('POST', 'connections/renpho', { timeZone, ...account }, cookie);
  const logins = () => server.calls.filter((call) => call.url.pathname.endsWith('/login')).length;

  it('se connecte, chiffre le mot de passe et relit toutes les six heures', async () => {
    const { cookie } = await register();
    const refused = await connectRenpho(cookie, { ...TEST_ACCOUNT, password: 'autre' });
    expect(refused.body).toEqual({ code: 'invalid_credentials' });
    expect((await connectRenpho(cookie)).status).toBe(200);
    const connection = await settled(cookie);
    expect(connection).toMatchObject({ source: 'renpho', status: 'active', error: null });
    expect(connection.nextSyncAt).toBe('2026-12-21T15:00:00.000Z');
    expect((await read(cookie)).records).toHaveLength(52);
    const row = await prisma.providerConnection.findFirstOrThrow();
    expect(JSON.stringify([row, connection])).not.toMatch(/alex@example|mot de passe|jeton-/);
  });

  it('ne reprend la session du téléphone que si l’utilisateur le demande', async () => {
    const { cookie } = await register();
    await connectRenpho(cookie);
    await settled(cookie);
    // Le téléphone se reconnecte : la session du site n'est plus acceptée.
    use();
    vi.setSystemTime(new Date('2026-12-21T15:01:00Z'));
    await connections().syncDue();
    expect(await settled(cookie)).toMatchObject({
      status: 'active',
      error: 'session_taken',
      nextSyncAt: null,
    });
    expect(logins()).toBe(0);
    await request('POST', 'connections/renpho/sync', {}, cookie);
    expect(await settled(cookie)).toMatchObject({ status: 'active', error: null });
    expect(logins()).toBe(1);
  });
});

describe('autorisation OAuth', () => {
  it.each(['google-health', 'strava', 'whoop', 'oura', 'withings', 'polar'])(
    '%s : identifiants, autorisation, retour, puis synchronisation',
    async (provider) => {
      const { cookie } = await register();
      const params = await authorize(cookie, provider);
      expect(params.get('client_id')).toBe(TEST_CLIENT.clientId);
      expect(params.get('redirect_uri')).toBe(
        `http://localhost:3000/api/connections/${provider}/callback`,
      );
      // Tant que l'autorisation n'est pas revenue, rien n'est présenté comme connecté.
      expect(await list(cookie)).toEqual([]);
      const back = await comeBack(cookie, provider, {
        code: 'code-de-test',
        state: params.get('state')!,
      });
      expect(back.status).toBe(303);
      expect(back.location).toBe(`http://localhost:3000/sources/${provider}?connexion=ok`);
      expect(await settled(cookie)).toMatchObject({
        source: provider,
        status: 'active',
        error: null,
        failures: [],
      });
      const { records } = await read(cookie);
      expect(records.length).toBeGreaterThan(0);
      expect(records.every((record: { source: string }) => record.source === provider)).toBe(true);
      await request('POST', `connections/${provider}/disconnect`, {}, cookie);
      expect(await list(cookie)).toEqual([]);
      expect((await read(cookie)).records).toHaveLength(records.length);
    },
  );

  it('rejette un retour forgé, périmé, refusé ou rejoué', async () => {
    const { cookie } = await register();
    const { cookie: other } = await register('sacha@example.test');
    const result = async (query: Record<string, string>, as = cookie) =>
      new URL((await comeBack(as, 'whoop', query)).location!).searchParams.get('connexion');
    expect(await result({ code: 'code-de-test', state: 'x' })).toBe('no_request');
    const state = (await authorize(cookie, 'whoop')).get('state')!;
    expect(await result({ code: 'code-de-test', state: 'forge' })).toBe('invalid_state');
    expect(await result({ code: 'code-de-test' })).toBe('invalid_state');
    expect(await result({ code: 'code-de-test', state }, other)).toBe('no_request');
    expect(await result({ error: 'access_denied', state })).toBe('access_denied');
    expect(await result({ code: 'faux', state })).toBe('invalid_credentials');
    vi.setSystemTime(new Date('2026-12-21T09:16:00Z'));
    expect(await result({ code: 'code-de-test', state })).toBe('invalid_state');
    vi.setSystemTime(new Date('2026-12-21T09:05:00Z'));
    expect(await result({ code: 'code-de-test', state })).toBe('ok');
    expect(await result({ code: 'code-de-test', state })).toBe('no_request');
    await settled(cookie);
    const signedOut = await comeBack('', 'whoop', { code: 'code-de-test', state });
    expect(signedOut.location).toBe('http://localhost:3000/connexion');
  });

  it('renouvelle le jeton et conserve celui de remplacement', async () => {
    const { cookie } = await register();
    const state = (await authorize(cookie, 'whoop')).get('state')!;
    await comeBack(cookie, 'whoop', { code: 'code-de-test', state });
    await settled(cookie);
    // Deux renouvellements de suite : le second échouerait avec l'ancien jeton.
    for (const time of ['11:00', '13:00']) {
      vi.setSystemTime(new Date(`2026-12-21T${time}:00Z`));
      await connections().syncDue();
      expect(await settled(cookie)).toMatchObject({ status: 'active', error: null });
    }
    const renewals = server.calls.filter((call) => call.body.includes('refresh_token'));
    expect(renewals).toHaveLength(2);
  });
});

describe('garanties', () => {
  it('isole les comptes et exige une session', async () => {
    const { cookie } = await register();
    const { cookie: other } = await register('sacha@example.test');
    await connectGarmin(cookie);
    await settled(cookie);
    expect(await list(other)).toEqual([]);
    expect((await request('POST', 'connections/garmin/sync', {}, other)).status).toBe(404);
    await request('POST', 'connections/garmin/disconnect', {}, other);
    expect(await list(cookie)).toHaveLength(1);
    expect((await request('GET', 'connections')).status).toBe(401);
    expect((await connectGarmin('')).status).toBe(401);
    const foreign = await request('POST', 'connections/garmin', {}, cookie, 'https://pirate.test');
    expect(foreign.status).toBe(403);
  });

  it('refuse un service inconnu ou des identifiants du mauvais type', async () => {
    const { cookie } = await register();
    const send = (provider: string, body: object) =>
      request('POST', `connections/${provider}`, body, cookie);
    expect((await send('inconnu', { timeZone, apiKey: TEST_KEY })).status).toBe(400);
    expect((await send('garmin', { timeZone, ...TEST_CLIENT })).status).toBe(400);
    expect((await send('strava', { timeZone, apiKey: TEST_KEY })).status).toBe(400);
    expect((await send('garmin', { timeZone, ...TEST_ACCOUNT })).status).toBe(400);
    expect((await send('renpho', { timeZone, apiKey: TEST_KEY })).status).toBe(400);
    expect((await send('garmin', { timeZone: 'Nulle/Part', apiKey: TEST_KEY })).status).toBe(400);
    expect((await send('garmin', { timeZone, apiKey: 'deux mots ici' })).status).toBe(400);
  });

  it('supprimer les données d’une source la déconnecte aussi', async () => {
    const { cookie } = await register();
    await connectGarmin(cookie);
    await settled(cookie);
    await request('POST', 'data/delete-source', { source: 'garmin' }, cookie);
    expect(await list(cookie)).toEqual([]);
    expect(await read(cookie)).toMatchObject({ records: [], imports: [], syncs: [] });
  });

  it('déconnecter pendant une synchronisation l’arrête', async () => {
    const { cookie } = await register();
    await connectGarmin(cookie);
    expect((await request('POST', 'connections/garmin/disconnect', {}, cookie)).status).toBe(204);
    const calls = server.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(server.calls.length).toBe(calls);
    expect(await list(cookie)).toEqual([]);
  });

  it('un secret copié vers un autre compte, modifié ou lu avec une autre clé est illisible', () => {
    const key = Buffer.alloc(32, 1);
    const secret = encryptSecret(key, 'alex:garmin', { apiKey: TEST_KEY });
    expect(decryptSecret(key, 'alex:garmin', secret)).toEqual({ apiKey: TEST_KEY });
    expect(encryptSecret(key, 'alex:garmin', { apiKey: TEST_KEY })).not.toBe(secret);
    expect(() => decryptSecret(key, 'sacha:garmin', secret)).toThrow();
    expect(() => decryptSecret(Buffer.alloc(32, 2), 'alex:garmin', secret)).toThrow();
    const altered = Buffer.from(secret, 'base64');
    altered[altered.length - 1]! ^= 1;
    expect(() => decryptSecret(key, 'alex:garmin', altered.toString('base64'))).toThrow();
  });

  it('crée une clé locale protégée, mais n’en invente jamais en production', () => {
    vi.stubEnv('SECRETS_KEY', '');
    const folder = mkdtempSync(path.join(tmpdir(), 'cle-'));
    const file = path.join(folder, 'sous-dossier/secrets-key');
    try {
      const key = loadSecretsKey(file)!;
      expect(key).toHaveLength(32);
      expect(loadSecretsKey(file)).toEqual(key);
      expect(statSync(file).mode & 0o777).toBe(0o600);
    } finally {
      rmSync(folder, { recursive: true });
    }
    vi.stubEnv('NODE_ENV', 'production');
    expect(loadSecretsKey(file)).toBeNull();
    vi.stubEnv('SECRETS_KEY', 'trop-court');
    expect(() => loadSecretsKey(file)).toThrow('32 octets');
    vi.stubEnv('SECRETS_KEY', Buffer.alloc(32, 3).toString('base64'));
    expect(loadSecretsKey(file)).toHaveLength(32);
  });
});
