import { dayKeyInTimeZone } from '@health/analytics';
import { instantKey, list, number, read, text } from '@health/imports';
import { createCipheriv, createDecipheriv } from 'node:crypto';
import { ProviderError, send, type ProviderClient } from './client';
import type { Provider, Tokens } from './provider';

const BASE_URL = 'https://cloud.renpho.com';
/** Clé commune à toutes les applications RENPHO avant la version 8 : elle ne protège aucun compte. */
const PAYLOAD_KEY = 'ed*wijdi$h6fe3ew';
/** RENPHO choisit la clé d'après cette version : l'augmenter rend les réponses illisibles. */
const APP_VERSION = '6.6.0';
const APP_HEADERS = { appVersion: APP_VERSION, platform: 'android' };

const PAGE_SIZE = 50;
const MAX_PAGES = 200;
const TABLE_COUNT = 24n;

const SUCCESS_CODES = new Set(['0', '101', '200', '20000']);
const REFUSED_LOGIN_CODES = new Set(['104', '106', '20001']);
const LOST_SESSION_CODES = new Set(['401', '403']);

/** Modèles d'appareils que l'application déclare à la connexion. */
const DEVICE_TYPES =
  '1 2 3 6 7 8 9 10 11 12 15 16 24 25 26 27 29 32 33 34 35 36 51 54 38 44 46 48 23 42 43 57 45 47 49 50 53 55 59 52 58 61 62 63 64 65 67 60 76 70 72 73 71'
    .split(' ')
    .map((type) => type.padStart(5, '0'));

/** Format imposé par RENPHO. AES-ECB est faible : c'est HTTPS qui protège réellement l'échange. */
export function encryptPayload(value: unknown) {
  const cipher = createCipheriv('aes-128-ecb', PAYLOAD_KEY, null);
  return {
    encryptData: Buffer.concat([
      cipher.update(JSON.stringify(value), 'utf8'),
      cipher.final(),
    ]).toString('base64'),
  };
}

type Reviver = (key: string, value: unknown, context?: { source?: string }) => unknown;

/** Les identifiants RENPHO dépassent la précision des nombres JavaScript : ils restent du texte. */
const keepLongIntegers: Reviver = (_, value, context) =>
  typeof value === 'number' && !Number.isSafeInteger(value) && /^\d+$/.test(context?.source ?? '')
    ? context!.source
    : value;

export function decryptPayload(data: string): unknown {
  try {
    const decipher = createDecipheriv('aes-128-ecb', PAYLOAD_KEY, null);
    const content = Buffer.concat([decipher.update(data, 'base64'), decipher.final()]);
    return JSON.parse(content.toString('utf8'), keepLongIntegers) as unknown;
  } catch {
    throw new ProviderError('unexpected');
  }
}

/** RENPHO répond 200 même en cas d'erreur : le vrai résultat est dans `code`. */
function unwrap(body: unknown): unknown {
  const code = String(read(body, 'code'));
  if (LOST_SESSION_CODES.has(code)) throw new ProviderError('expired');
  if (REFUSED_LOGIN_CODES.has(code)) throw new ProviderError('invalid_credentials');
  if (code === '429') throw new ProviderError('rate_limited');
  if (!SUCCESS_CODES.has(code)) throw new ProviderError('unexpected');
  const data = text(read(body, 'data'));
  return data && decryptPayload(data);
}

/** Échéance inscrite dans le jeton (JWT), en millisecondes. */
function expiryOf(token: string): number | null {
  try {
    const claims: unknown = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
    );
    const expiry = number(read(claims, 'exp'));
    return expiry && expiry * 1000;
  } catch {
    return null;
  }
}

async function login(
  fetch: Parameters<typeof send>[0],
  { email, password }: { email: string; password: string },
): Promise<Tokens> {
  const response = await send(
    fetch,
    `${BASE_URL}/renpho-aggregation/user/login`,
    {
      json: encryptPayload({
        questionnaire: {},
        login: {
          email,
          password,
          areaCode: 'US',
          appRevision: APP_VERSION,
          cellphoneType: 'Web',
          systemType: '11',
          platform: 'android',
        },
        bindingList: { deviceTypes: DEVICE_TYPES },
      }),
    },
    APP_HEADERS,
  );
  if (response.status === 429) throw new ProviderError('rate_limited');
  if (response.status >= 500) throw new ProviderError('unavailable');
  if (response.status === 401 || response.status === 403) {
    throw new ProviderError('invalid_credentials');
  }
  if (!response.ok) throw new ProviderError('unexpected');
  const body: unknown = await response.json().catch(() => null);
  const account = read(unwrap(body), 'login');
  const accessToken = text(read(account, 'token'));
  const accountId = String(read(account, 'id') ?? '');
  if (!accessToken || !/^\d+$/.test(accountId)) throw new ProviderError('unexpected');
  return { accessToken, refreshToken: null, expiresAt: expiryOf(accessToken), accountId };
}

const STORES = {
  scale: '/RenphoHealth/scale/queryAllMeasureDataList',
  compositionScale: '/RenphoHealth/scale/queryBodyCompositionMeasureData',
};
type Store = keyof typeof STORES;

function readRows(page: unknown): unknown[] {
  if (Array.isArray(page)) return page;
  for (const name of ['list', 'data', 'records', 'measurements']) {
    const rows = read(page, name);
    if (Array.isArray(rows)) return rows;
  }
  return [];
}

async function readTable(client: ProviderClient, store: Store, table: string, userId: string) {
  const rows: unknown[] = [];
  const seen = new Set<string>();
  for (let pageNum = 1; pageNum <= MAX_PAGES; pageNum += 1) {
    const page = readRows(
      await client.json(STORES[store], {
        json: encryptPayload({
          pageNum,
          pageSize: PAGE_SIZE,
          userIds: [userId],
          tableName: table,
        }),
      }),
    );
    // Le serveur répète parfois la dernière page au lieu d'en renvoyer une vide.
    const fresh = page.filter((row) => {
      const id = String(read(row, 'id') ?? JSON.stringify(row));
      return !seen.has(id) && seen.add(id);
    });
    rows.push(...fresh);
    if (!fresh.length || page.length < PAGE_SIZE) break;
  }
  return rows;
}

/** Pesées du titulaire du compte seulement, même si la balance est partagée en famille. */
async function readWeighings(client: ProviderClient, userId: string): Promise<unknown[]> {
  const counts = await client.json('/renpho-aggregation/device/countV2', {
    json: encryptPayload({ names: ['scale', 'compositionScale'] }),
  });
  const tables = new Map<string, Record<Store, number>>();
  for (const store of Object.keys(STORES) as Store[]) {
    for (const item of list(read(counts, store))) {
      const table = text(read(item, 'tableName'));
      const users = [read(item, 'userIds')].flat().map(String);
      if (!table || !users.includes(userId)) continue;
      const known = tables.get(table) ?? { scale: 0, compositionScale: 0 };
      tables.set(table, { ...known, [store]: number(read(item, 'count')) ?? 0 });
    }
  }
  if (!tables.size) {
    const table = `measurements_info_${BigInt(userId) % TABLE_COUNT}`;
    tables.set(table, { scale: 0, compositionScale: 0 });
  }
  const rows: unknown[] = [];
  for (const [table, count] of tables) {
    // Compteurs parfois à zéro à tort : on essaie alors l'un puis l'autre.
    const isUncounted = !count.scale && !count.compositionScale;
    const composition =
      isUncounted || count.compositionScale
        ? await readTable(client, 'compositionScale', table, userId)
        : [];
    const simple =
      count.scale || (isUncounted && !composition.length)
        ? await readTable(client, 'scale', table, userId)
        : [];
    // La mesure la plus complète passe en dernier et l'emporte.
    rows.push(...simple, ...composition);
  }
  return rows;
}

/**
 * Accès NON OFFICIEL : RENPHO n'a pas d'API publique. Ce protocole est celui de son application, décrit
 * par le projet libre renpho-api (licence MIT). Il peut cesser de fonctionner sans préavis.
 * Voir docs/adr/0009-unofficial-renpho.md.
 */
export const renpho: Provider = {
  id: 'renpho',
  baseUrl: BASE_URL,
  // Tout l'historique est relu à chaque fois : le service ne filtre pas par date.
  historyDays: 1,
  syncIntervalMinutes: 360,
  pacingMs: 1500,
  unwrap,
  auth: { kind: 'password', exchange: login },
  headers: ({ accessToken, accountId = '' }) => ({
    ...APP_HEADERS,
    token: accessToken,
    userId: accountId,
  }),
  steps: [
    {
      id: 'weight',
      label: 'Pesées',
      windowDays: 3650,
      async run({ client, collector, timeZone, accountId }) {
        if (!accountId) throw new ProviderError('expired');
        for (const row of await readWeighings(client, accountId)) {
          const owner = read(row, 'bUserId');
          if (owner !== undefined && owner !== null && String(owner) !== accountId) continue;
          const stamp = number(read(row, 'timeStamp')) ?? number(read(row, 'time_stamp'));
          const weightKg = number(read(row, 'weight'));
          if (!stamp || !weightKg) continue;
          // À la minute, comme l'export CSV : la même pesée n'est pas comptée deux fois.
          const time = Math.floor((stamp > 1e12 ? stamp : stamp * 1000) / 60_000) * 60_000;
          const measuredAt = new Date(time).toISOString();
          const muscle = number(read(row, 'sinew'));
          const bone = number(read(row, 'bone'));
          const lean = number(read(row, 'fatFreeWeight'));
          // Unités non documentées : muscle et os ne sont gardés que si leur somme, en kilogrammes,
          // donne bien la masse maigre.
          const isInKilograms =
            muscle && bone && lean && lean < weightKg && Math.abs(muscle + bone - lean) <= 0.3;
          collector.add('renpho', {
            kind: 'body',
            key: instantKey(time),
            data: {
              date: dayKeyInTimeZone(measuredAt, timeZone),
              measuredAt,
              weightKg,
              bodyFatPercent: number(read(row, 'bodyfat')) || null,
              muscleMassKg: isInKilograms ? muscle : null,
              waterPercent: number(read(row, 'water')) || null,
              boneMassKg: isInKilograms ? bone : null,
              visceralFat: number(read(row, 'visfat')) || null,
            },
          });
        }
      },
    },
  ],
};
