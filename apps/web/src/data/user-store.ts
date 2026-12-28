import { parseSportProfile } from '@health/evolution';
import { callApi } from './api';
import { EMPTY_ENTRIES, type UserEntries } from './health';
import {
  DEFAULT_SETTINGS,
  parseProfile,
  renewLayout,
  WIDGETS,
  type Settings,
  type WidgetId,
} from './settings';

/** Avant l'enregistrement dans le compte, les saisies vivaient dans le navigateur sous cette clé. */
const legacyKey = (accountId: string) => `health-platform:v1:${accountId}`;
const SAVE_DELAY = 150;
const RETRY_DELAY = 5000;

/** Saisies telles que l'API les conserve. `revision` 0 : rien n'a encore été enregistré. */
export interface StoredState {
  revision: number;
  data: unknown;
}

export interface UserState {
  entries: UserEntries;
  settings: Settings;
}

export const INITIAL_STATE: UserState = { entries: EMPTY_ENTRIES, settings: DEFAULT_SETTINGS };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reprend chaque champ connu si son type correspond, sinon sa valeur par défaut. */
function restore<T extends object>(defaults: T, stored: unknown): T {
  if (!isRecord(stored)) return defaults;
  const result = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    const [fallback, value] = [defaults[key] as unknown, stored[key]];
    const isValid =
      fallback === null
        ? value === null || typeof value === 'string'
        : Array.isArray(fallback)
          ? Array.isArray(value)
          : typeof value === typeof fallback && isRecord(value) === isRecord(fallback);
    if (isValid) result[key] = value as T[typeof key];
  }
  return result;
}

/** Relit des saisies enregistrées par cette version ou une plus ancienne. */
export function parseState(stored: unknown): UserState {
  if (!isRecord(stored)) return INITIAL_STATE;
  const settings = restore(DEFAULT_SETTINGS, stored.settings);
  const known = settings.widgets.filter((widget) => widget?.id in WIDGETS);
  const missing = DEFAULT_SETTINGS.widgets.filter(
    ({ id }) => !known.some((widget) => widget.id === id),
  );
  return {
    entries: restore(EMPTY_ENTRIES, stored.entries),
    settings: {
      ...settings,
      profile: parseProfile(isRecord(stored.settings) ? stored.settings.profile : null),
      sport: parseSportProfile(isRecord(stored.settings) ? stored.settings.sport : null),
      ...renewLayout({ widgets: [...known, ...missing], keyMetrics: settings.keyMetrics }),
      notifications: { ...DEFAULT_SETTINGS.notifications, ...settings.notifications },
      analysis: { ...DEFAULT_SETTINGS.analysis, ...settings.analysis },
    },
  };
}

type Change = (current: UserState) => UserState;

let state = INITIAL_STATE;
let revision = 0;
/** Modifications pas encore confirmées par l'API, rejouées si un autre appareil a écrit entre-temps. */
let pending: Change[] = [];
let isSaving = false;
let hasFailed = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function schedule(delay: number) {
  clearTimeout(timer);
  timer = setTimeout(() => void save(), delay);
}

async function save() {
  if (isSaving || !pending.length) return;
  isSaving = true;
  const sent = pending.length;
  const result = await callApi<{ revision: number }>('PUT', 'data/state', {
    revision,
    data: state,
  });
  isSaving = false;
  if (result.isOk) {
    revision = result.data.revision;
    pending = pending.slice(sent);
    hasFailed = false;
    if (pending.length) schedule(SAVE_DELAY);
  } else if (result.code === 'conflict') {
    const latest = (result.body as { state: StoredState }).state;
    revision = latest.revision;
    state = pending.reduce((current, change) => change(current), parseState(latest.data));
    schedule(0);
  } else {
    hasFailed = true;
    schedule(RETRY_DELAY);
  }
  notify();
}

export const userStore = {
  /** Ouvre les saisies d'un compte, et y transfère celles restées dans ce navigateur. */
  open(accountId: string, stored: StoredState) {
    clearTimeout(timer);
    pending = [];
    hasFailed = false;
    revision = stored.revision;
    state = parseState(stored.data);
    if (revision === 0) {
      try {
        const local = localStorage.getItem(legacyKey(accountId));
        if (local) {
          const transferred = parseState(JSON.parse(local));
          // Effacées du navigateur seulement une fois présentes dans le compte.
          const forget = userStore.subscribe(() => {
            if (revision === 0) return;
            forget();
            localStorage.removeItem(legacyKey(accountId));
          });
          userStore.update(() => transferred);
        }
      } catch {
        // Stockage local refusé ou illisible : il n'y a rien à transférer.
      }
    }
    notify();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => state,
  getServerSnapshot: () => INITIAL_STATE,
  update(change: Change) {
    state = change(state);
    pending.push(change);
    schedule(SAVE_DELAY);
    notify();
  },
  /** Enregistre sans attendre, avant de quitter le compte. */
  flush: () => save(),
  /** Vrai si la dernière tentative d'enregistrement a échoué. */
  hasSaveFailed: () => hasFailed,
  hasUnsavedChanges: () => pending.length > 0,
  /** Efface saisies et réglages, mais garde le profil dont dépendent les calculs. */
  clear() {
    userStore.update((current) => ({
      ...INITIAL_STATE,
      settings: { ...INITIAL_STATE.settings, profile: current.settings.profile },
    }));
  },
};

let counter = 0;
export function createId(): string {
  counter += 1;
  return `user-${Date.now().toString(36)}-${counter}`;
}

export function moveWidget(
  widgets: Settings['widgets'],
  id: WidgetId,
  offset: -1 | 1,
): Settings['widgets'] {
  const from = widgets.findIndex((widget) => widget.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= widgets.length) return widgets;
  const result = [...widgets];
  [result[from], result[to]] = [result[to]!, result[from]!];
  return result;
}
