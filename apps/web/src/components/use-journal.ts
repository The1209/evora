import type { PersonalEntry } from '@health/evolution';
import { useToast } from '@health/ui';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { assistantStore, refreshAssistant } from '@/data/assistant';
import { journalStore, saveEntry } from '@/data/journal';

export const useJournal = () =>
  useSyncExternalStore(
    journalStore.subscribe,
    journalStore.getSnapshot,
    journalStore.getServerSnapshot,
  );

/** Enregistre et prévient. Vrai si l'écrit est bien dans le compte. */
export function useSaveEntry() {
  const toast = useToast();
  return useCallback(
    async (entry: PersonalEntry, message = 'Enregistré') => {
      const result = await saveEntry(entry);
      toast(
        {
          saved: message,
          conflict:
            'Cet écrit a changé sur un autre appareil. Relisez-le, puis enregistrez à nouveau.',
          failed: 'Non enregistré : le service ne répond pas. Votre texte est toujours ici.',
        }[result],
      );
      return result === 'saved';
    },
    [toast],
  );
}

export function useAssistant() {
  useEffect(() => void refreshAssistant(), []);
  return useSyncExternalStore(
    assistantStore.subscribe,
    assistantStore.getSnapshot,
    assistantStore.getServerSnapshot,
  );
}
