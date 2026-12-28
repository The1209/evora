import { normalize } from './safety';
import { entryTitle, KINDS, newestFirst, type PersonalEntry } from './entries';

const COMMON = new Set(
  'avec dans pour mais plus cette quel quelle quels quelles comment sont etre avoir fait faire comme tout tous leur leurs elle elles nous vous sans entre aussi donc alors quand meme'.split(
    ' ',
  ),
);

const keywords = (text: string) =>
  new Set(
    (normalize(text).match(/[a-z]{4,}/g) ?? [])
      .filter((word) => !COMMON.has(word))
      .map((word) => word.replace(/[sx]$/, '')),
  );

/** Recherche insensible aux accents et à la casse, dans tout ce que l'utilisateur a écrit. */
export function matchesSearch(entry: PersonalEntry, query: string): boolean {
  const content = normalize(
    [
      entry.title,
      entry.text,
      ...Object.values(entry.fields),
      ...entry.notes.map((n) => n.text),
    ].join(' '),
  );
  return normalize(query)
    .split(/\s+/)
    .every((word) => content.includes(word));
}

const clip = (text: string, length: number) =>
  text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;

/** Écrit résumé pour l'assistant. Les réponses de l'assistant n'y figurent pas comme des faits. */
export function describeEntry(entry: PersonalEntry, length: number): string {
  const lines = [
    `${KINDS[entry.kind].label} du ${entry.date} : ${entryTitle(entry)}`,
    entry.title ? entry.text : '',
    ...KINDS[entry.kind].fields
      .filter(({ key }) => entry.fields[key])
      .map(({ key, label }) => `${label} : ${entry.fields[key]}`),
    ...entry.notes
      .filter(({ author }) => author === 'me')
      .map(({ at, text }) => `Ajout du ${at.slice(0, 10)} : ${text}`),
  ];
  return clip(lines.filter(Boolean).join('\n'), length);
}

/** Ce qui mérite d'être retenu d'un échange. */
export const MEMORY_TOPICS = {
  objectif: 'Objectif ou envie',
  valeur: 'Valeur',
  peur: 'Peur ou doute',
  besoin: 'Besoin ou préférence',
  relation: 'Relation',
  decision: 'Décision',
} as const;
export type MemoryTopic = keyof typeof MEMORY_TOPICS;

/**
 * Écrits que l'assistant peut relire. Un souvenir suit l'écrit dont il vient : en retirer le partage le
 * retire aussi. Un souvenir dépassé n'est plus relu.
 */
function readable(entries: readonly PersonalEntry[], excludeId?: string) {
  const closed = new Set(entries.filter((entry) => !entry.isShared).map(({ id }) => id));
  return entries.filter(
    (entry) =>
      entry.isShared &&
      entry.id !== excludeId &&
      entry.kind !== 'card' &&
      (entry.kind !== 'memory' ||
        (entry.isOpen && entry.fields.from !== excludeId && !closed.has(entry.fields.from ?? ''))),
  );
}

const sharedWords = (wanted: Set<string>, entry: PersonalEntry) => {
  const words = keywords(entry.kind === 'memory' ? entry.text : describeEntry(entry, 4000));
  return [...wanted].filter((word) => words.has(word)).length;
};

/**
 * Choisit les écrits utiles à une réflexion : uniquement ceux que l'utilisateur partage, d'abord ceux qui
 * parlent du même sujet, puis les plus récents.
 */
export function selectMemory(
  entries: readonly PersonalEntry[],
  about: string,
  { excludeId, limit = 6 }: { excludeId?: string; limit?: number } = {},
): PersonalEntry[] {
  const wanted = keywords(about);
  return readable(entries, excludeId)
    .sort(newestFirst)
    .map((entry, rank) => ({ entry, score: sharedWords(wanted, entry) * 10 - rank }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Souvenirs qui parlent vraiment du même sujet, du plus proche au plus lointain. */
export function recallMemories(
  entries: readonly PersonalEntry[],
  about: string,
  excludeId: string,
  limit = 2,
): PersonalEntry[] {
  const wanted = keywords(about);
  return readable(entries, excludeId)
    .filter(({ kind }) => kind === 'memory')
    .map((entry) => ({ entry, score: sharedWords(wanted, entry) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || newestFirst(a.entry, b.entry))
    .slice(0, limit)
    .map(({ entry }) => entry);
}

/** Phrases pas encore retenues, sans tenir compte des accents ni de la casse. */
export function notYetRemembered(entries: readonly PersonalEntry[], sentences: readonly string[]) {
  const known = new Set(
    entries.filter(({ kind }) => kind === 'memory').map(({ text }) => normalize(text)),
  );
  return [...new Set(sentences)].filter((sentence) => !known.has(normalize(sentence)));
}
