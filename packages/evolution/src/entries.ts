import type { DayKey, Instant } from '@health/types';

export const THEMES = {
  self: 'Moi',
  emotions: 'Émotions',
  relations: 'Relations',
  work: 'Vie professionnelle',
  money: 'Argent et liberté',
  meaning: 'Sens et valeurs',
  learning: 'Apprentissage',
  body: 'Corps et santé',
} as const;
export type Theme = keyof typeof THEMES;

export type EntryKind =
  | 'journal'
  | 'situation'
  | 'decision'
  | 'answer'
  | 'vision'
  | 'capacity'
  | 'experience'
  | 'card'
  | 'indicator'
  | 'dialogue'
  | 'memory';

export interface EntryNote {
  id: string;
  at: Instant;
  /** Une réponse de l'assistant n'est jamais confondue avec les mots de l'utilisateur. */
  author: 'me' | 'assistant';
  text: string;
}

/** Écrit personnel. Seul `text` est attendu : le reste approfondit, sans jamais être obligatoire. */
export interface PersonalEntry {
  id: string;
  kind: EntryKind;
  theme: Theme;
  title: string;
  text: string;
  date: DayKey;
  fields: Record<string, string>;
  /** Suite dans le temps : évolutions, observations, échanges avec l'assistant. */
  notes: EntryNote[];
  /** Réflexion en cours, expérience à vivre, capacité travaillée. */
  isOpen: boolean;
  /** L'assistant ne lit que les écrits partagés un par un. */
  isShared: boolean;
  /** Jour où revenir sur cet écrit. */
  reviewOn: DayKey | null;
}

export interface StoredEntry {
  entry: PersonalEntry;
  revision: number;
}

export interface FieldSpec {
  key: string;
  label: string;
}

export interface KindSpec {
  label: string;
  plural: string;
  titleLabel: string;
  textLabel: string;
  fields: FieldSpec[];
  /** Ce que contient la suite datée. */
  notesLabel: string;
  closedLabel: string;
}

const field = (key: string, label: string): FieldSpec => ({ key, label });

export const KINDS: Record<EntryKind, KindSpec> = {
  journal: {
    label: 'Journal',
    plural: 'Pages de journal',
    titleLabel: 'Titre (facultatif)',
    textLabel: 'Racontez librement',
    fields: [field('emotions', 'Émotions ressenties'), field('success', 'Une satisfaction')],
    notesLabel: 'Suite',
    closedLabel: 'Close',
  },
  situation: {
    label: 'Réflexion',
    plural: 'Réflexions',
    titleLabel: 'En une phrase',
    textLabel: 'Que se passe-t-il ?',
    fields: [
      field('facts', 'Les faits, tels qu’une caméra les verrait'),
      field('feelings', 'Ce que je ressens'),
      field('questions', 'Mes interrogations'),
      field('people', 'Personnes concernées, si je souhaite les mentionner'),
      field('hypotheses', 'Mes hypothèses'),
      field('interpretations', 'D’autres interprétations possibles'),
      field('solutions', 'Solutions envisagées'),
      field('decision', 'Ce que je décide'),
      field('actions', 'Ce que j’ai entrepris'),
      field('lessons', 'Ce que j’en retiens'),
    ],
    notesLabel: 'Évolution de la situation',
    closedLabel: 'Apaisée',
  },
  decision: {
    label: 'Décision',
    plural: 'Décisions',
    titleLabel: 'La décision à prendre',
    textLabel: 'Le contexte',
    fields: [
      field('options', 'Les options, y compris ne rien faire'),
      field('motivations', 'Mes motivations'),
      field('emotions', 'Mes émotions du moment'),
      field('hypotheses', 'Ce que je tiens pour vrai sans l’avoir vérifié'),
      field('risks', 'Les risques'),
      field('consequences', 'Les conséquences possibles'),
      field('choice', 'Ma décision'),
      field('expected', 'Le résultat que j’attends'),
      field('actual', 'Le résultat obtenu'),
    ],
    notesLabel: 'Retours sur cette décision',
    closedLabel: 'Prise',
  },
  answer: {
    label: 'Introspection',
    plural: 'Réponses',
    titleLabel: 'Question',
    textLabel: 'Ma réponse aujourd’hui',
    fields: [],
    notesLabel: 'Compléments',
    closedLabel: 'Close',
  },
  vision: {
    label: 'Vision',
    plural: 'Visions',
    titleLabel: 'Horizon',
    textLabel: 'La vie que je souhaite à cet horizon',
    fields: [
      field('values', 'Ce qui compte pour moi'),
      field('steps', 'Ce qui m’en rapprocherait'),
    ],
    notesLabel: 'Compléments',
    closedLabel: 'Remplacée',
  },
  capacity: {
    label: 'Capacité',
    plural: 'Capacités',
    titleLabel: 'Capacité',
    textLabel: 'Pourquoi la travailler, et dans quelles situations ?',
    fields: [field('sign', 'À quoi verrai-je que je progresse ?')],
    notesLabel: 'Observations et exemples concrets',
    closedLabel: 'En pause',
  },
  experience: {
    label: 'Expérience',
    plural: 'Expériences',
    titleLabel: 'L’expérience',
    textLabel: 'Racontez, ou dites ce qui vous attire',
    fields: [
      field('discovered', 'Ce que j’ai découvert'),
      field('learned', 'Ce que j’ai appris'),
      field('felt', 'Ce que j’ai ressenti'),
      field('surprised', 'Ce qui m’a surpris'),
      field('changed', 'Ce qui a changé ma manière de penser'),
      field('again', 'Ce que je veux reproduire ou approfondir'),
    ],
    notesLabel: 'Souvenirs',
    closedLabel: 'Vécue',
  },
  card: {
    label: 'Fiche',
    plural: 'Fiches',
    titleLabel: 'Question ou notion',
    textLabel: 'Réponse, avec vos mots',
    fields: [field('source', 'Source')],
    notesLabel: 'Compléments',
    closedLabel: 'Archivée',
  },
  indicator: {
    label: 'Repère financier',
    plural: 'Repères financiers',
    titleLabel: 'Repère',
    textLabel: 'Ce que ce chiffre change pour moi (facultatif)',
    fields: [field('value', 'Valeur')],
    notesLabel: 'Compléments',
    closedLabel: 'Archivé',
  },
  dialogue: {
    label: 'Échange',
    plural: 'Échanges',
    titleLabel: 'Sujet',
    textLabel: 'De quoi voulez-vous parler ?',
    fields: [],
    notesLabel: 'Échange',
    closedLabel: 'Clos',
  },
  memory: {
    label: 'Souvenir',
    plural: 'Souvenirs de l’assistant',
    titleLabel: 'Sujet',
    textLabel: 'Ce que l’assistant doit retenir',
    fields: [field('about', 'Sujet')],
    notesLabel: 'Compléments',
    closedLabel: 'Dépassé',
  },
};

export const HORIZONS = [
  { value: '1', label: 'Dans 1 an' },
  { value: '3', label: 'Dans 3 ans' },
  { value: '5', label: 'Dans 5 ans' },
  { value: '10', label: 'Dans 10 ans' },
  { value: '20', label: 'Dans 20 ans' },
  { value: 'long', label: 'Plus loin encore' },
] as const;

/** Repères facultatifs : quelques chiffres choisis, jamais une comptabilité. */
export const INDICATORS = [
  { key: 'cushion', label: 'Épargne de sécurité', unit: 'mois de dépenses' },
  { key: 'savingRate', label: 'Part du revenu épargnée', unit: '%' },
  { key: 'worth', label: 'Patrimoine net', unit: '€' },
  { key: 'freeTime', label: 'Temps libre choisi', unit: 'heures par semaine' },
] as const;

export const LIMITS = { title: 200, text: 20_000, field: 5_000, notes: 500 } as const;

/** Du plus récent au plus ancien ; à date égale, l'ordre reste stable. */
export const newestFirst = (a: PersonalEntry, b: PersonalEntry) =>
  b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

export const entryTitle = (entry: PersonalEntry) =>
  entry.title || entry.text.split('\n')[0]!.slice(0, 80) || KINDS[entry.kind].label;
