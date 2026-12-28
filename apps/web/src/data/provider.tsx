'use client';

import type { HealthDataset } from '@health/types';
import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { createFormatter, type Formatter } from '@/lib/format';
import { mergeHealth, type Health, type UserEntries } from './health';
import { getDataset } from './repository';
import type { Settings } from './settings';
import { userStore } from './user-store';

interface HealthContextValue {
  health: Health;
  entries: UserEntries;
  settings: Settings;
  format: Formatter;
  hasStorageFailed: boolean;
}

const HealthContext = createContext<HealthContextValue | null>(null);

/** Au retour sur l'onglet, recharge les données si le jour a changé. */
function subscribeToDay(listener: () => void) {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}

export function HealthProvider({
  children,
  fallback,
  accountName,
}: {
  children: ReactNode;
  /** Prénom du compte, repris tant que les réglages n'en indiquent pas un autre. */
  accountName: string | null;
  fallback: ReactNode;
}) {
  // Le jour courant dépend du navigateur : rien n'est rendu côté serveur, d'où l'état de chargement.
  const dataset = useSyncExternalStore<HealthDataset | null>(
    subscribeToDay,
    getDataset,
    () => null,
  );
  const { entries, settings } = useSyncExternalStore(
    userStore.subscribe,
    userStore.getSnapshot,
    userStore.getServerSnapshot,
  );
  const hasStorageFailed = useSyncExternalStore(
    userStore.subscribe,
    userStore.hasStorageFailed,
    () => false,
  );
  const health = useMemo(
    () => dataset && mergeHealth(dataset, entries, settings.firstName ?? accountName),
    [dataset, entries, settings.firstName, accountName],
  );
  const timeZone = dataset?.profile.timeZone;
  const format = useMemo(
    () => createFormatter(settings.units, timeZone ?? 'UTC'),
    [settings.units, timeZone],
  );
  if (!health) return fallback;
  return (
    <HealthContext value={{ health, entries, settings, format, hasStorageFailed }}>
      {children}
    </HealthContext>
  );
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
