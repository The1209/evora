import { addDays, diffDays } from '@health/analytics';
import type { DayKey } from '@health/types';
import type { EntryKind, PersonalEntry } from './entries';

/** Jours écoulés depuis 1970, sans dépendre du fuseau. */
export const epochDay = (day: DayKey) => diffDays('1970-01-01', day);

/** Écrits à revoir : fiches, décisions et réflexions dont l'échéance est passée. */
export const dueEntries = (entries: readonly PersonalEntry[], today: DayKey) =>
  entries
    .filter(
      ({ reviewOn, kind, isOpen }) => reviewOn && reviewOn <= today && (kind !== 'card' || isOpen),
    )
    .sort((a, b) => a.reviewOn!.localeCompare(b.reviewOn!));

/**
 * Révision espacée : chaque réussite éloigne la suivante (1, 2, 5, 12, 29 jours…, un an au plus), un
 * oubli ramène au lendemain.
 */
export function reviewCard(card: PersonalEntry, isKnown: boolean, today: DayKey): PersonalEntry {
  const previous = Number(card.fields.interval ?? 0);
  const interval = !isKnown ? 1 : previous < 1 ? 1 : Math.min(365, Math.round(previous * 2.4));
  return {
    ...card,
    fields: {
      ...card.fields,
      interval: String(isKnown ? interval : 0),
      missed: String(Number(card.fields.missed ?? 0) + (isKnown ? 0 : 1)),
    },
    reviewOn: addDays(today, interval),
  };
}

/** Réponses à une même question, ou versions d'une même vision, de la plus récente à la plus ancienne. */
export const versionsOf = (
  entries: readonly PersonalEntry[],
  kind: 'answer' | 'vision' | 'indicator',
  key: string,
) => entries.filter((entry) => entry.kind === kind && entry.fields.key === key);

export interface EvolutionReport {
  counts: Partial<Record<EntryKind, number>>;
  lessons: { entry: PersonalEntry; text: string }[];
  decisions: PersonalEntry[];
  experiences: PersonalEntry[];
  closed: PersonalEntry[];
  observations: { entry: PersonalEntry; text: string }[];
}

const LESSON_FIELDS = ['lessons', 'learned', 'changed', 'actual'];

/** Relecture d'une période. Rien n'y est noté ni jugé : elle rassemble ce qui a été écrit. */
export function evolutionReport(
  entries: readonly PersonalEntry[],
  from: DayKey,
  to: DayKey,
): EvolutionReport {
  const isWithin = (day: DayKey) => day >= from && day <= to;
  const written = entries.filter((entry) => isWithin(entry.date));
  const counts: EvolutionReport['counts'] = {};
  for (const { kind } of written) {
    // Un souvenir répète une phrase déjà comptée avec son échange.
    if (kind !== 'memory') counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return {
    counts,
    lessons: written.flatMap((entry) =>
      LESSON_FIELDS.flatMap((key) =>
        entry.fields[key] ? [{ entry, text: entry.fields[key] }] : [],
      ),
    ),
    decisions: written.filter(({ kind, fields }) => kind === 'decision' && fields.choice),
    experiences: written.filter(({ kind, isOpen }) => kind === 'experience' && !isOpen),
    closed: written.filter(({ kind, isOpen }) => kind === 'situation' && !isOpen),
    observations: entries
      .filter(({ kind }) => kind === 'capacity')
      .flatMap((entry) =>
        entry.notes
          .filter(({ at, author }) => author === 'me' && isWithin(at.slice(0, 10)))
          .map(({ text }) => ({ entry, text })),
      ),
  };
}
