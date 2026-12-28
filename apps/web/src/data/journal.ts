import {
  newestFirst,
  type EntryKind,
  type EntryNote,
  type PersonalEntry,
  type StoredEntry,
  type Theme,
} from '@health/evolution';
import type { DayKey } from '@health/types';
import { callApi } from './api';

/** Écrits personnels du compte, du plus récent au plus ancien. */
let stored: StoredEntry[] = [];
let entries: PersonalEntry[] = [];
const EMPTY: PersonalEntry[] = [];
const listeners = new Set<() => void>();

function set(next: StoredEntry[]) {
  stored = next;
  entries = next.map(({ entry }) => entry).sort(newestFirst);
  listeners.forEach((listener) => listener());
}

export const journalStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => entries,
  getServerSnapshot: () => EMPTY,
};

export async function openJournal(): Promise<boolean> {
  const result = await callApi<StoredEntry[]>('GET', 'entries');
  if (result.isOk) set(result.data);
  return result.isOk;
}

/** Identifiant aléatoire, disponible aussi quand le site n'est pas servi en HTTPS. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

export const newEntry = (
  kind: EntryKind,
  theme: Theme,
  date: DayKey,
  values: Partial<PersonalEntry> = {},
): PersonalEntry => ({
  id: newId(),
  kind,
  theme,
  title: '',
  text: '',
  date,
  fields: {},
  notes: [],
  isOpen: true,
  isShared: false,
  reviewOn: null,
  ...values,
});

export const newNote = (author: EntryNote['author'], text: string): EntryNote => ({
  id: newId(),
  at: new Date().toISOString(),
  author,
  text,
});

const replace = (item: StoredEntry) =>
  set([...stored.filter(({ entry }) => entry.id !== item.entry.id), item]);

export type SaveResult = 'saved' | 'conflict' | 'failed';

/**
 * Enregistre un écrit. En cas de conflit, la version de l'autre appareil est relue et rien n'est écrasé :
 * le texte saisi reste dans le formulaire, et un nouvel enregistrement est un choix explicite.
 */
export async function saveEntry(entry: PersonalEntry): Promise<SaveResult> {
  const revision = stored.find((item) => item.entry.id === entry.id)?.revision ?? 0;
  const result = await callApi<{ revision: number }>('PUT', `entries/${entry.id}`, {
    revision,
    entry,
  });
  if (result.isOk) {
    replace({ entry, revision: result.data.revision });
    return 'saved';
  }
  if (result.code !== 'conflict') return 'failed';
  const { current } = result.body as { current: StoredEntry | null };
  if (current) replace(current);
  else set(stored.filter((item) => item.entry.id !== entry.id));
  return 'conflict';
}

export async function deleteEntry(id: string): Promise<boolean> {
  const { isOk } = await callApi('POST', `entries/${id}/delete`);
  // Les souvenirs tirés de cet écrit disparaissent avec lui.
  if (isOk) set(stored.filter(({ entry }) => entry.id !== id && entry.fields.from !== id));
  return isOk;
}

export async function deleteAllEntries(): Promise<boolean> {
  const { isOk } = await callApi('POST', 'entries/delete-all');
  if (isOk) set([]);
  return isOk;
}
