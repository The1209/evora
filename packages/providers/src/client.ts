export type Fetch = typeof fetch;

/**
 * - `invalid_credentials` : clé ou identifiants refusés pendant la connexion ;
 * - `expired` : accès révoqué ou périmé, une nouvelle connexion est nécessaire ;
 * - `forbidden` : le compte ou l'autorisation ne donne pas accès à cette donnée ;
 * - `rate_limited` : quota atteint, à reprendre plus tard ;
 * - `unavailable` : le service ne répond pas ;
 * - `session_taken` : le service n'accepte qu'une session, reprise par un autre appareil ;
 * - `unexpected` : réponse illisible ou requête refusée.
 */
export type ProviderErrorCode =
  | 'invalid_credentials'
  | 'expired'
  | 'session_taken'
  | 'forbidden'
  | 'rate_limited'
  | 'unavailable'
  | 'unexpected';

/** Ne contient jamais ni la réponse ni l'adresse appelée : elles peuvent porter un secret. */
export class ProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(code);
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  query?: Record<string, string | number>;
  json?: unknown;
  form?: Record<string, string>;
}

export interface ProviderClient {
  /** `null` si le service répond qu'il n'a rien pour cette demande. */
  json(path: string, options?: RequestOptions): Promise<unknown>;
  bytes(path: string): Promise<Uint8Array | null>;
}

const TIMEOUT_MS = 30_000;
const DEFAULT_RETRY_SECONDS = 15 * 60;
const MAX_RETRY_SECONDS = 24 * 3600;
const MAX_RESPONSE_BYTES = 50 * 1024 * 1024;

function retryAfter(response: Response): number {
  const value = response.headers.get('retry-after') ?? '';
  const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
  return seconds > 0 ? Math.min(Math.ceil(seconds), MAX_RETRY_SECONDS) : DEFAULT_RETRY_SECONDS;
}

/** Appel brut. Une panne réseau devient `unavailable`, sauf si l'arrêt a été demandé. */
export async function send(
  fetch: Fetch,
  url: string,
  { method, query, json, form }: RequestOptions = {},
  headers: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<Response> {
  const target = new URL(url);
  for (const [name, value] of Object.entries(query ?? {})) {
    target.searchParams.set(name, String(value));
  }
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  try {
    return await fetch(target.toString(), {
      method: method ?? (json || form ? 'POST' : 'GET'),
      headers: {
        accept: 'application/json',
        ...(json !== undefined && { 'content-type': 'application/json' }),
        ...(form && { 'content-type': 'application/x-www-form-urlencoded' }),
        ...headers,
      },
      body:
        json !== undefined ? JSON.stringify(json) : form && new URLSearchParams(form).toString(),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ProviderError('unavailable');
  }
}

export function parseJson(content: string): unknown {
  if (!content.trim()) return null;
  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new ProviderError('unexpected');
  }
}

export interface ClientOptions {
  fetch: Fetch;
  baseUrl: string;
  /** Jeton d'accès valide. `isRefused` : le précédent vient d'être rejeté. */
  getToken(isRefused: boolean): Promise<string>;
  /** En-têtes d'identification, si le service n'utilise pas `Authorization`. */
  getHeaders?(): Record<string, string>;
  /** Délai de courtoisie entre deux appels. */
  pacingMs: number;
  signal?: AbortSignal;
  /** Certains services annoncent leurs erreurs dans une réponse 200. */
  unwrap?(body: unknown): unknown;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createClient(options: ClientOptions): ProviderClient {
  let nextCall = 0;

  async function attempt<T>(
    path: string,
    request: RequestOptions,
    parse: (response: Response) => Promise<T>,
    isRetry: boolean,
  ): Promise<T | null> {
    options.signal?.throwIfAborted();
    const token = await options.getToken(isRetry);
    const delay = nextCall - Date.now();
    if (delay > 0) await wait(delay);
    options.signal?.throwIfAborted();
    nextCall = Date.now() + options.pacingMs;
    const response = await send(
      options.fetch,
      options.baseUrl + path,
      request,
      options.getHeaders?.() ?? { authorization: `Bearer ${token}` },
      options.signal,
    );
    try {
      if (response.status === 401 || (response.status === 403 && options.getHeaders)) {
        throw new ProviderError('expired');
      }
      if (response.status === 403) throw new ProviderError('forbidden');
      if (response.status === 404 || response.status === 204) return null;
      if (response.status === 429) throw new ProviderError('rate_limited', retryAfter(response));
      if (response.status >= 500) throw new ProviderError('unavailable');
      if (!response.ok) throw new ProviderError('unexpected');
      if (Number(response.headers.get('content-length')) > MAX_RESPONSE_BYTES) {
        throw new ProviderError('unexpected');
      }
      return await parse(response);
    } catch (error) {
      // Un jeton peut être périmé plus tôt qu'annoncé : une seule nouvelle tentative.
      if (error instanceof ProviderError && error.code === 'expired' && !isRetry) {
        return attempt(path, request, parse, true);
      }
      if (error instanceof ProviderError || options.signal?.aborted) throw error;
      throw new ProviderError('unavailable');
    }
  }

  return {
    json: (path, request = {}) =>
      attempt(
        path,
        request,
        async (response) => {
          const body = parseJson(await response.text());
          return options.unwrap ? options.unwrap(body) : body;
        },
        false,
      ),
    bytes: (path) =>
      attempt(path, {}, async (response) => new Uint8Array(await response.arrayBuffer()), false),
  };
}
