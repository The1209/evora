import type { DayKey } from '@health/types';
import { normalize } from './safety';

/** Le récapitulatif suit la journée : la nuit le matin, puis ce qui a été fait. */
export type Moment = 'morning' | 'day' | 'evening';

export const MOMENTS: Record<Moment, string> = {
  morning: 'Votre matin',
  day: 'Votre journée jusqu’ici',
  evening: 'Le bilan de votre journée',
};

const EVENING_ENDS = 4;

/** Avant quatre heures du matin, la soirée appartient encore à la veille. */
export function momentAt(hour: number): { moment: Moment; isPreviousDay: boolean } {
  if (hour < EVENING_ENDS) return { moment: 'evening', isPreviousDay: true };
  return { moment: hour < 12 ? 'morning' : hour < 18 ? 'day' : 'evening', isPreviousDay: false };
}

/** Conseils écrits à la main et choisis par des règles : le modèle n'en donne pas. */
export const ADVICE = {
  easyDay: 'Gardez un effort léger aujourd’hui : marche, mobilité ou repos.',
  steadyDay: 'Une séance en endurance, où vous pouvez tenir une conversation, semble adaptée.',
  goodDay: 'Une séance plus soutenue est envisageable si vos sensations le confirment.',
  feelings: 'Sans mesure de récupération, fiez-vous à vos sensations pour doser l’effort.',
  earlyNight: 'Prévoyez un coucher plus tôt ce soir pour compenser la nuit passée.',
  refuel: 'Après votre séance, prenez un repas complet et buvez régulièrement.',
  drink: 'Gardez une gourde à portée de main d’ici ce soir.',
  walk: 'Une marche de quelques minutes suffirait à couper la journée.',
  easyTomorrow: 'Demain, préférez une journée facile : votre corps a besoin d’absorber cet effort.',
  protein: 'Demain, répartissez une portion de protéines à chaque repas.',
  drinkTomorrow: 'Demain, commencez à boire dès le matin, sans attendre la soif.',
  afterAlcohol: 'Buvez de l’eau avant de dormir et gardez une matinée légère demain.',
  regular: 'Couchez-vous à votre heure habituelle : la régularité aide autant que la durée.',
} as const;

export type AdviceId = keyof typeof ADVICE;

export interface BriefingFact {
  key: string;
  label: string;
  value: string;
  comment: string | null;
  tone: 'good' | 'watch' | 'neutral';
  /** Le même constat en une phrase, sans chiffre : c'est tout ce que lit le modèle. `null` : rien à en dire. */
  sentence: string | null;
  /** Faux si la source interdit de transmettre la mesure à une IA. */
  isShared: boolean;
}

/** Récapitulatif rédigé, gardé pour ne pas solliciter le modèle à chaque visite. */
export interface Briefing {
  date: DayKey;
  moment: Moment;
  /** Empreinte des constats résumés : différente, elle appelle une nouvelle rédaction. */
  digest: string;
  /** `null` : le texte vient des règles, celui du modèle ayant été écarté. */
  model: string | null;
  text: string;
  /** Constats apparus ou modifiés depuis la visite précédente. */
  news: string[];
}

const factDigest = ({ key, value }: BriefingFact) => `${key}=${value}`;
export const briefingDigest = (facts: readonly BriefingFact[]) => facts.map(factDigest).join('|');

/** Ce qui a changé depuis le récapitulatif précédent du même moment. */
export function briefingNews(
  previous: Briefing | undefined,
  date: DayKey,
  moment: Moment,
  facts: readonly BriefingFact[],
): string[] {
  if (previous?.date !== date || previous.moment !== moment) return [];
  const known = previous.digest.split('|');
  return facts.filter((fact) => !known.includes(factDigest(fact))).map(({ key }) => key);
}

const isSentence = (text: string | null): text is string => text !== null;
const WEIGHTS = { watch: 0, good: 1, neutral: 2 };

/** Phrases à raconter, ce qui mérite attention d'abord. */
export const briefingSentences = (facts: readonly BriefingFact[]) =>
  facts
    .toSorted((a, b) => WEIGHTS[a.tone] - WEIGHTS[b.tone])
    .map(({ sentence }) => sentence)
    .filter(isSentence);

/** En dessous, un petit modèle comble le vide en inventant : les règles suffisent. */
export const BRIEFING_MIN = 3;

/** Sujets qu'un récapitulatif peut aborder. Un sujet absent des constats est une invention. */
const TOPICS = [
  /dormi|sommeil|nuit|reveil/,
  /variabilite|vfc/,
  /coeur|cœur|frequence cardiaque/,
  /recuper/,
  /sport|seance|entrain|course|courir|couru|nage|natation|velo|muscu|tennis|randonnee|trail|ski/,
  /marche|\bpas de la journee|\bvos pas\b/,
  /mang|repas|aliment|nourri|dejeun|dine/,
  /proteine/,
  /\b(bu|boire|eau|hydrat\w*)\b/,
  /alcool|verre/,
  /stress/,
  /\bdemain\b/,
];

/** Couples de constats opposés : l'un dans les faits et l'autre dans le texte est un contresens. */
const OPPOSITES: [RegExp, RegExp][] = [
  [/moins dormi/, /dormi plus|(mieux|bien|davantage|suffisamment) dormi|bonne nuit/],
  [/dormi plus/, /moins dormi|mal dormi|peu dormi/],
  [/variabilite cardiaque est plus basse/, /variabilite[^.]*(plus (haute|elevee)|en hausse)/],
  [/variabilite cardiaque est plus haute/, /variabilite[^.]*(plus (basse|faible)|en baisse)/],
  [/bat plus vite/, /bat plus lentement/],
  [/bat plus lentement/, /bat plus vite/],
  [/recuperation estimee est basse/, /recuperation[^.]*(bonne|excellente|elevee)|bien recupere/],
  [/recuperation estimee est bonne/, /recuperation[^.]*(basse|faible|mauvaise)|mal recupere/],
  [/bu au moins un litre/, /pas (assez )?bu|peu bu|manque d'eau/],
  [/aucune seance/, /avez (fait|effectue|termine|poursuivi) (une|votre|la) /],
  [/peu bu/, /bien (bu|hydrate)|suffisamment bu/],
];

/** Jugements qu'aucun constat ne contient, et restes de mise en forme. */
const UNFOUNDED = /\bsaine?s?\b|equilibre|[{}[\]]/;

/** Vrai si le texte ne parle que des constats fournis et n'en inverse aucun. */
export function isFaithful(text: string, facts: readonly string[]): boolean {
  const [written, known] = [normalize(text), normalize(facts.join(' '))];
  return (
    !UNFOUNDED.test(written) &&
    TOPICS.every((topic) => !topic.test(written) || topic.test(known)) &&
    OPPOSITES.every(([fact, reversed]) => !fact.test(known) || !reversed.test(written))
  );
}
