import { EMPTY_ENTRIES, type UserEntries } from './health';
import { DEFAULT_SETTINGS, WIDGETS, type Settings, type WidgetId } from './settings';

/** Persistance locale provisoire, en attendant l'enregistrement des saisies par l'API. */
const DEMO_KEY = 'health-platform:v1';
let storageKey = DEMO_KEY;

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

export function parseState(raw: string | null): UserState {
  if (!raw) return INITIAL_STATE;
  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return INITIAL_STATE;
  }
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
      widgets: [...known, ...missing],
      notifications: { ...DEFAULT_SETTINGS.notifications, ...settings.notifications },
      analysis: { ...DEFAULT_SETTINGS.analysis, ...settings.analysis },
    },
  };
}

let state: UserState | null = null;
let storageFailed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export const userStore = {
  /** Sépare les saisies : deux comptes d'un même navigateur ne voient jamais celles de l'autre. */
  open(accountId: string | null) {
    storageKey = accountId ? `${DEMO_KEY}:${accountId}` : DEMO_KEY;
    state = null;
    notify();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      state = parseState(event.newValue);
      notify();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  },
  getSnapshot(): UserState {
    if (!state) {
      try {
        state = parseState(localStorage.getItem(storageKey));
      } catch {
        storageFailed = true;
        state = INITIAL_STATE;
      }
    }
    return state;
  },
  getServerSnapshot: () => INITIAL_STATE,
  update(change: (current: UserState) => UserState) {
    state = change(userStore.getSnapshot());
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      storageFailed = false;
    } catch {
      storageFailed = true;
    }
    notify();
  },
  hasStorageFailed: () => storageFailed,
  clear() {
    state = INITIAL_STATE;
    try {
      localStorage.removeItem(storageKey);
    } catch {
      storageFailed = true;
    }
    notify();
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
