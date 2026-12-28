import type { SyncedSource } from '@health/types';
import { callApi } from './api';
import { reloadAccountData } from './repository';

export type ProviderErrorCode =
  | 'invalid_credentials'
  | 'expired'
  | 'session_taken'
  | 'forbidden'
  | 'rate_limited'
  | 'unavailable'
  | 'unexpected';

export interface Connection {
  source: SyncedSource;
  status: 'active' | 'expired';
  error: ProviderErrorCode | null;
  /** Parties en échec lors de la dernière synchronisation ; le reste est à jour. */
  failures: { label: string; code: ProviderErrorCode }[];
  /** Séances dont le tracé reste à recevoir. */
  remainingDetails: number;
  lastSyncAt: string | null;
  nextSyncAt: string | null;
  isSyncing: boolean;
}

export interface ConnectionList {
  isAvailable: boolean;
  redirectBase: string;
  connections: Connection[];
}

export type ConnectionState = ConnectionList | 'loading' | 'failed';
export type Credentials =
  | { apiKey: string }
  | { email: string; password: string }
  | { clientId: string; clientSecret: string };

const POLL_MS = 3000;
let state: ConnectionState = 'loading';
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export const connectionStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => state,
  getServerSnapshot: (): ConnectionState => 'loading',
};

const syncDates = (list: ConnectionState) =>
  typeof list === 'string'
    ? ''
    : list.connections.map(({ source, lastSyncAt }) => `${source}${lastSyncAt ?? ''}`).join();

/**
 * Relit l'état des connexions et suit une synchronisation jusqu'à sa fin, même si l'utilisateur change
 * de page. Les mesures sont rechargées dès qu'il y en a de nouvelles.
 */
export async function refreshConnections(): Promise<void> {
  clearTimeout(timer);
  const result = await callApi<ConnectionList>('GET', 'connections');
  clearTimeout(timer);
  const previous = state;
  // Une coupure passagère ne doit pas faire disparaître l'état déjà connu.
  if (result.isOk) state = result.data;
  else if (typeof previous === 'string') state = 'failed';
  const isSyncing = typeof state !== 'string' && state.connections.some((item) => item.isSyncing);
  if (isSyncing) timer = setTimeout(() => void refreshConnections(), POLL_MS);
  if (typeof previous !== 'string' && syncDates(previous) !== syncDates(state)) {
    await reloadAccountData();
  }
  listeners.forEach((listener) => listener());
}

const REFRESH_MS = 5 * 60_000;

/** Montre les mesures synchronisées entre-temps sur une page laissée ouverte, ou au retour dessus. */
export function followConnections(): () => void {
  const refresh = () => {
    if (document.visibilityState === 'visible') void refreshConnections();
  };
  refresh();
  const interval = setInterval(refresh, REFRESH_MS);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', refresh);
  };
}

/** Code d'erreur, ou `null`. Un service OAuth ouvre ensuite sa propre page d'autorisation. */
export async function connect(
  source: SyncedSource,
  credentials: Credentials,
): Promise<string | null> {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const result = await callApi<{ authorizeUrl: string | null }>('POST', `connections/${source}`, {
    timeZone,
    ...credentials,
  });
  if (!result.isOk) return result.code;
  if (result.data.authorizeUrl) window.location.assign(result.data.authorizeUrl);
  else await refreshConnections();
  return null;
}

export async function syncNow(source: SyncedSource): Promise<boolean> {
  const { isOk } = await callApi('POST', `connections/${source}/sync`);
  await refreshConnections();
  return isOk;
}

export async function disconnect(source: SyncedSource): Promise<boolean> {
  const { isOk } = await callApi('POST', `connections/${source}/disconnect`);
  await Promise.all([refreshConnections(), reloadAccountData()]);
  return isOk;
}
