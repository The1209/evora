'use client';

import { assembleDataset, dayKeyInTimeZone } from '@health/analytics';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createFormatter, type Formatter } from '@/lib/format';
import { followConnections } from './connections';
import { mergeHealth, type Health, type UserEntries } from './health';
import { dataStore } from './repository';
import type { ProfileSettings, Settings } from './settings';
import { userStore } from './user-store';

interface HealthContextValue {
  health: Health;
  entries: UserEntries;
  settings: Settings;
  format: Formatter;
  hasSaveFailed: boolean;
}

const HealthContext = createContext<HealthContextValue | null>(null);

const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const currentDay = () => dayKeyInTimeZone(new Date(), deviceTimeZone());

/** Au retour sur l'onglet, le jour a pu changer. */
function subscribeToDay(listener: () => void) {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}

export const useUserState = () =>
  useSyncExternalStore(userStore.subscribe, userStore.getSnapshot, userStore.getServerSnapshot);

export function HealthProvider({
  children,
  accountName,
  profile,
}: {
  children: ReactNode;
  /** Prénom du compte, repris tant que les réglages n'en indiquent pas un autre. */
  accountName: string;
  profile: ProfileSettings;
}) {
  const today = useSyncExternalStore(subscribeToDay, currentDay, () => '');
  const data = useSyncExternalStore(
    dataStore.subscribe,
    dataStore.getSnapshot,
    dataStore.getServerSnapshot,
  );
  const { entries, settings } = useUserState();
  const hasSaveFailed = useSyncExternalStore(
    userStore.subscribe,
    userStore.hasSaveFailed,
    () => false,
  );
  useUnsavedWarning();
  useEffect(followConnections, []);
  const firstName = settings.firstName ?? accountName;
  const dataset = useMemo(
    () =>
      assembleDataset({
        ...data,
        profile: { ...profile, firstName: accountName, timeZone: deviceTimeZone() },
        today,
      }),
    [data, profile, accountName, today],
  );
  const health = useMemo(
    () => mergeHealth(dataset, entries, firstName),
    [dataset, entries, firstName],
  );
  const { timeZone } = health.profile;
  const format = useMemo(
    () => createFormatter(settings.units, timeZone),
    [settings.units, timeZone],
  );
  return (
    <HealthContext value={{ health, entries, settings, format, hasSaveFailed }}>
      {children}
    </HealthContext>
  );
}

/** Prévient avant de fermer une page dont les dernières saisies n'ont pas atteint le compte. */
function useUnsavedWarning() {
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (userStore.hasUnsavedChanges()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
}

export function useHealth(): HealthContextValue {
  const value = useContext(HealthContext);
  if (!value) throw new Error('useHealth doit être utilisé sous HealthProvider');
  return value;
}

export function updateEntries(change: (entries: UserEntries) => Partial<UserEntries>) {
  userStore.update((state) => ({
    ...state,
    entries: { ...state.entries, ...change(state.entries) },
  }));
}

export function updateSettings(change: (settings: Settings) => Partial<Settings>) {
  userStore.update((state) => ({
    ...state,
    settings: { ...state.settings, ...change(state.settings) },
  }));
}
