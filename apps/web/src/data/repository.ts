import type {
  Activity,
  ActivitySample,
  HealthRecord,
  SourceConnection,
  SourceId,
  StoredRecord,
} from '@health/types';
import { callApi } from './api';
import { openJournal } from './journal';
import { userStore, type StoredState } from './user-store';

/** Mesures importées du compte. Seul point d'accès de l'interface à ces données. */
export interface AccountData {
  records: StoredRecord[];
  connections: SourceConnection[];
}

interface DataResponse {
  records: StoredRecord[];
  imports: { source: SourceId; fileName: string; createdAt: string }[];
  syncs: { source: SourceId; lastSyncAt: string }[];
  state: StoredState;
}

const EMPTY: AccountData = { records: [], connections: [] };
let data = EMPTY;
const listeners = new Set<() => void>();

export const dataStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => data,
  getServerSnapshot: () => EMPTY,
};

/** Dernière mise à jour de chaque source, par fichier ou par synchronisation. */
function toConnections({ imports, syncs }: DataResponse): SourceConnection[] {
  const updates = [
    ...imports.map(({ createdAt, ...item }) => ({ ...item, lastImportAt: createdAt })),
    ...syncs.map(({ source, lastSyncAt }) => ({
      source,
      fileName: null,
      lastImportAt: lastSyncAt,
    })),
  ].sort((a, b) => b.lastImportAt.localeCompare(a.lastImportAt));
  return [...new Set(updates.map(({ source }) => source))].map((source) =>
    updates.find((update) => update.source === source)!,
  );
}

async function load(): Promise<StoredState | null> {
  const result = await callApi<DataResponse>('GET', 'data');
  if (!result.isOk) return null;
  data = { records: result.data.records, connections: toConnections(result.data) };
  samples.clear();
  listeners.forEach((listener) => listener());
  return result.data.state;
}

/** Charge le compte à l'ouverture. Faux si le service ne répond pas. */
export async function openAccountData(accountId: string): Promise<boolean> {
  const [state, hasJournal] = await Promise.all([load(), openJournal()]);
  if (!state || !hasJournal) return false;
  userStore.open(accountId, state);
  return true;
}

/** Relit les mesures après une synchronisation, sans toucher aux saisies en cours. */
export async function reloadAccountData(): Promise<void> {
  await load();
}

const samples = new Map<string, Promise<ActivitySample[]>>();

/** Tracé d'une séance, chargé à la demande. Rejette la promesse si le service ne répond pas. */
export function getActivitySamples({ source, externalId }: Activity): Promise<ActivitySample[]> {
  const path = `data/samples/${source}/${encodeURIComponent(externalId)}`;
  let request = samples.get(path);
  if (!request) {
    request = callApi<ActivitySample[]>('GET', path).then((result) => {
      if (result.isOk) return result.data;
      samples.delete(path);
      throw new Error(result.code);
    });
    samples.set(path, request);
  }
  return request;
}

const MAX_BATCH_RECORDS = 1000;
/** Sous la limite de 4 Mo acceptée par l'API, caractères accentués compris. */
const MAX_BATCH_LENGTH = 1_500_000;

export function* batches(records: readonly HealthRecord[]): Generator<HealthRecord[]> {
  let batch: HealthRecord[] = [];
  let length = 0;
  for (const record of records) {
    const size = JSON.stringify(record).length;
    if (batch.length && (batch.length >= MAX_BATCH_RECORDS || length + size > MAX_BATCH_LENGTH)) {
      yield batch;
      batch = [];
      length = 0;
    }
    batch.push(record);
    length += size;
  }
  if (batch.length) yield batch;
}

/**
 * Enregistre un import dans le compte. Réimporter met à jour les mêmes mesures : un import interrompu
 * peut donc être relancé sans risque.
 */
export async function saveImport(
  sources: { source: SourceId; records: HealthRecord[] }[],
  fileName: string,
  onProgress: (ratio: number) => void,
): Promise<boolean> {
  const total = sources.reduce((sum, { records }) => sum + records.length, 0) || 1;
  let saved = 0;
  for (const { source, records } of sources) {
    for (const batch of batches(records)) {
      const result = await callApi('POST', 'data/records', { source, records: batch });
      if (!result.isOk) return false;
      saved += batch.length;
      onProgress(saved / total);
    }
    const result = await callApi('POST', 'data/imports', { source, fileName });
    if (!result.isOk) return false;
  }
  return (await load()) !== null;
}

export async function deleteSource(source: SourceId): Promise<boolean> {
  const result = await callApi('POST', 'data/delete-source', { source });
  return result.isOk && (await load()) !== null;
}
