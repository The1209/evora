import { useEffect, useSyncExternalStore } from 'react';
import { connectionStore, refreshConnections } from '@/data/connections';

export function useConnections() {
  useEffect(() => void refreshConnections(), []);
  return useSyncExternalStore(
    connectionStore.subscribe,
    connectionStore.getSnapshot,
    connectionStore.getServerSnapshot,
  );
}
