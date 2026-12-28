import { entryTitle, KINDS, newestFirst, type PersonalEntry } from './entries';

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const COMMON = new Set(
  'avec dans pour mais plus cette quel quelle quels quelles comment sont etre avoir fait faire comme tout tous leur leurs elle elles nous vous sans entre aussi donc alors quand meme'.split(
    ' ',
  ),
);

const keywords = (text: string) =>
  new Set((normalize(text).match(/[a-z]{4,}/g) ?? []).filter((word) => !COMMON.has(word)));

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
  return entries
    .filter((entry) => entry.isShared && entry.id !== excludeId && entry.kind !== 'card')
    .sort(newestFirst)
    .map((entry, rank) => {
      const words = keywords(describeEntry(entry, 4000));
      const shared = [...wanted].filter((word) => words.has(word)).length;
      return { entry, score: shared * 10 - rank };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry)
    .sort((a, b) => a.date.localeCompare(b.date));
}
