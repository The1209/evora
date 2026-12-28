import { addDays, diffDays, median, weekdayIndex } from '@health/analytics';
import type { DayKey, Sport } from '@health/types';
import { sportSpec, type CoachSport, type Intensity, type SportProfile } from './sports';

/** Ce que l'assistant reçoit : un résumé chiffré, jamais l'historique brut ni une position. */
export interface CoachSituation {
  today: DayKey;
  profile: SportProfile;
  recovery: number | null;
  loadRatio: number | null;
  sleepMinutes: number | null;
  usualSleepMinutes: number | null;
  hrvMs: number | null;
  usualHrvMs: number | null;
  restingHeartRate: number | null;
  usualRestingHeartRate: number | null;
  /** Ressenti du jour, de 1 à 5. */
  fatigue: number | null;
  soreness: number | null;
  energy: number | null;
  stress: number | null;
  /** Séances des 28 derniers jours, jour en cours compris. */
  sessions: { date: DayKey; sport: Sport; minutes: number; load: number | null }[];
}

export type Form = 'fresh' | 'steady' | 'tired' | 'unknown';

export const FORMS: Record<Form, string> = {
  fresh: 'Vous semblez en forme',
  steady: 'Forme habituelle',
  tired: 'Des signes de fatigue',
  unknown: 'Forme non estimable',
};

export interface FormReading {
  form: Form;
  reasons: string[];
}

const hours = (minutes: number) =>
  `${Math.floor(minutes / 60)} h ${String(Math.round(minutes) % 60).padStart(2, '0')}`;

/** Le signal le plus prudent l'emporte : un bon score n'efface pas des douleurs déclarées. */
export function readForm(situation: CoachSituation): FormReading {
  const { recovery, loadRatio, sleepMinutes, usualSleepMinutes, fatigue, soreness, energy } =
    situation;
  const tired: string[] = [];
  const watch: string[] = [];
  const good: string[] = [];
  if (recovery !== null) {
    const text = `Récupération estimée à ${recovery} sur 100`;
    (recovery < 40 ? tired : recovery < 62 ? watch : good).push(text);
  }
  if (sleepMinutes !== null && usualSleepMinutes !== null) {
    const missing = usualSleepMinutes - sleepMinutes;
    const text = `${hours(sleepMinutes)} de sommeil, pour ${hours(usualSleepMinutes)} d’habitude`;
    (missing > 90 ? tired : missing > 30 ? watch : good).push(text);
  }
  if (fatigue !== null) {
    const text = `Fatigue ressentie : ${fatigue} sur 5`;
    (fatigue >= 4 ? tired : fatigue === 3 ? watch : good).push(text);
  }
  if (soreness !== null && soreness >= 3) {
    (soreness >= 4 ? tired : watch).push(`Douleurs musculaires : ${soreness} sur 5`);
  }
  if (energy !== null && energy <= 2) watch.push(`Énergie ressentie : ${energy} sur 5`);
  if (loadRatio !== null) {
    const percent = Math.round(loadRatio * 100);
    if (loadRatio > 1.3) {
      (loadRatio > 1.6 ? tired : watch).push(
        `Charge des 7 derniers jours à ${percent} % de votre moyenne`,
      );
    }
  }
  // La récupération ou le ressenti sont nécessaires : une nuit seule ne dit pas la forme.
  const isKnown = recovery !== null || fatigue !== null || sleepMinutes !== null;
  const form = !isKnown ? 'unknown' : tired.length ? 'tired' : watch.length ? 'steady' : 'fresh';
  return { form, reasons: [...tired, ...watch, ...good] };
}

export const PLAN_DAYS = 7;
export type Choice = 'rest' | `${CoachSport}:${Intensity}`;

export interface PlannedDay {
  date: DayKey;
  choice: Choice;
  /** Ce qui a limité la journée, à expliquer. */
  limit: Limit | null;
}

export type Limit =
  | 'trained'
  | 'unavailable'
  | 'tired'
  | 'steady'
  | 'recovering'
  | 'afterHard'
  | 'streak'
  | 'weekly'
  | 'comeback'
  | 'unknown';

export const LIMITS_TEXT: Record<Limit, string> = {
  trained: 'Une séance est déjà enregistrée ce jour.',
  unavailable: 'Vous n’avez pas indiqué ce jour comme disponible.',
  tired: 'Vos signaux de fatigue demandent d’alléger.',
  steady: 'Votre forme est moyenne : l’intensité peut attendre un jour.',
  recovering: 'La reprise est progressive après un jour de fatigue.',
  afterHard: 'La veille est exigeante : le corps a besoin d’une journée légère.',
  streak: 'Plusieurs jours de sport se suivent : un repos aide à progresser.',
  weekly: 'Votre nombre de séances de la semaine est atteint.',
  comeback: 'Après un arrêt, l’intensité attend que la régularité soit revenue.',
  unknown: 'Sans mesure de forme, mieux vaut éviter l’intensité.',
};

const ORDER: Record<Intensity, number> = { easy: 1, moderate: 2, hard: 3 };
const INTENSITIES = ['easy', 'moderate', 'hard'] as const;
const MAX_STREAK = { beginner: 2, regular: 3, advanced: 5 };

export const splitChoice = (choice: Choice) =>
  choice === 'rest' ? null : (choice.split(':') as [CoachSport, Intensity]);

export const allChoices = ({ sports }: SportProfile): Choice[] => [
  'rest',
  ...sports.flatMap(({ sport }) => INTENSITIES.map((item): Choice => `${sport}:${item}`)),
];

/** Une séance bien plus chargée que d'habitude, ou très longue. */
function isHeavy(
  session: CoachSituation['sessions'][number],
  sessions: CoachSituation['sessions'],
) {
  const usual = median(sessions.map(({ load }) => load));
  if (session.load !== null && usual) return session.load > usual * 1.5;
  return session.minutes >= 100;
}

interface DayContext {
  date: DayKey;
  /** Intensité permise : 0 repos, 1 facile, 2 modérée, 3 intense. */
  cap: number;
  /** Séances faites ou prévues par sport sur la semaine. */
  done: Map<CoachSport, number>;
  sinceHard: number;
  sinceSession: number;
}

/** Construit les jours un à un : chaque limite dépend de ce qui précède. */
function walk(situation: CoachSituation, pick: (day: DayContext) => Choice): PlannedDay[] {
  const { today, profile, sessions } = situation;
  const { form } = readForm(situation);
  const target = profile.sports.reduce((total, { perWeek }) => total + perWeek, 0);
  const trained = new Set(sessions.map(({ date }) => date));
  const heavy = new Set(
    sessions.filter((session) => isHeavy(session, sessions)).map(({ date }) => date),
  );
  const count = (date: DayKey) =>
    Array.from({ length: 6 }, (_, i) => addDays(date, -1 - i)).filter((day) => trained.has(day))
      .length;
  const streak = (date: DayKey) => {
    let length = 0;
    while (trained.has(addDays(date, -1 - length))) length += 1;
    return length;
  };
  const done = new Map(
    profile.sports.map(({ sport }) => {
      const { recorded } = sportSpec(sport);
      const from = addDays(today, -6);
      return [
        sport,
        sessions.filter((item) => item.date >= from && recorded.includes(item.sport)).length,
      ];
    }),
  );
  return Array.from({ length: PLAN_DAYS }, (_, index): PlannedDay => {
    const date = addDays(today, index);
    const caps: [number, Limit][] = [];
    if (index === 0 && trained.has(date)) caps.push([0, 'trained']);
    if (!profile.days.includes(weekdayIndex(date))) caps.push([0, 'unavailable']);
    if (streak(date) >= MAX_STREAK[profile.level]) caps.push([0, 'streak']);
    if (count(date) >= target) caps.push([0, 'weekly']);
    if (form === 'tired' && index < 3) {
      caps.push(index === 0 ? [0, 'tired'] : [index === 1 ? 1 : 2, 'recovering']);
    }
    if (heavy.has(addDays(date, -1))) caps.push([1, 'afterHard']);
    if (form === 'steady' && index === 0) caps.push([2, 'steady']);
    if (profile.goal === 'comeback') caps.push([2, 'comeback']);
    if (form === 'unknown') caps.push([2, 'unknown']);
    const [cap, reason] = caps.reduce((a, b) => (b[0] < a[0] ? b : a), [3, null] as [
      number,
      Limit | null,
    ]);
    const lastHard = [...heavy]
      .filter((day) => day < date)
      .sort()
      .at(-1);
    const lastSession = [...trained]
      .filter((day) => day < date)
      .sort()
      .at(-1);
    const since = (day: DayKey | undefined) => (day ? diffDays(day, date) : 99);
    const wanted = pick({
      date,
      cap,
      done,
      sinceHard: since(lastHard),
      sinceSession: since(lastSession),
    });
    const parts = splitChoice(wanted);
    if (!parts || cap === 0) return { date, choice: 'rest', limit: cap === 0 ? reason : null };
    const [sport, intensity] = parts;
    const isLowered = ORDER[intensity] > cap;
    const kept = isLowered ? INTENSITIES[cap - 1]! : intensity;
    trained.add(date);
    if (kept === 'hard') heavy.add(date);
    done.set(sport, (done.get(sport) ?? 0) + 1);
    return { date, choice: `${sport}:${kept}`, limit: ORDER[kept] === cap ? reason : null };
  });
}

/** Programme obtenu par règles seules : sert de base, et de repli quand l'IA est indisponible. */
export function planByRules(situation: CoachSituation): PlannedDay[] {
  const { sports } = situation.profile;
  const target = sports.reduce((total, { perWeek }) => total + perWeek, 0);
  // Trois séances se répartissent sur la semaine plutôt que trois jours de suite.
  const spacing = Math.max(1, Math.floor(7 / target));
  return walk(situation, ({ cap, done, sinceHard, sinceSession }) => {
    if (sinceSession < Math.min(spacing, 3)) return 'rest';
    const missing = ({ sport, perWeek }: (typeof sports)[number]) =>
      perWeek - (done.get(sport) ?? 0);
    const next = [...sports].sort((a, b) => missing(b) - missing(a))[0]!;
    const wanted =
      cap === 3 && sinceHard > 2 ? 'hard' : cap >= 2 && sinceHard > 1 ? 'moderate' : 'easy';
    return `${next.sport}:${wanted}`;
  });
}

/** Applique les mêmes limites aux choix de l'IA : elle propose, les règles ont le dernier mot. */
export function enforcePlan(situation: CoachSituation, choices: readonly Choice[]): PlannedDay[] {
  const allowed = new Set(allChoices(situation.profile));
  return walk(situation, ({ date }) => {
    const choice = choices[diffDays(situation.today, date)] ?? 'rest';
    return allowed.has(choice) ? choice : 'rest';
  });
}

export interface AdvisedSession {
  sport: string;
  title: string;
  minutes: number;
  content: string;
  purpose: string;
  intensity: Intensity;
}

const LEVEL_FACTOR = { beginner: 0.75, regular: 1, advanced: 1.15 };
const INTENSITY_FACTOR = { easy: 0.8, moderate: 1, hard: 0.9 };

/** Séance détaillée. La durée part de vos séances habituelles dans ce sport, dès qu'il y en a trois. */
export function describeSession(choice: Choice, situation: CoachSituation): AdvisedSession | null {
  const parts = splitChoice(choice);
  if (!parts) return null;
  const [sport, intensity] = parts;
  const { label, recorded, sessions } = sportSpec(sport);
  const template = sessions[intensity];
  const past = situation.sessions.filter((item) => recorded.includes(item.sport));
  const usual = past.length >= 3 ? median(past.map(({ minutes }) => minutes)) : null;
  const minutes = usual
    ? usual * INTENSITY_FACTOR[intensity]
    : template.minutes * LEVEL_FACTOR[situation.profile.level];
  return {
    sport: label,
    title: template.title,
    minutes: Math.max(15, Math.round(minutes / 5) * 5),
    content: template.content,
    purpose: template.purpose,
    intensity,
  };
}

/** Raison d'un jour, sans IA. */
export function explainDay({ choice, limit }: PlannedDay, situation: CoachSituation): string {
  const session = describeSession(choice, situation);
  const reason = limit ? LIMITS_TEXT[limit] : '';
  if (!session) return reason || 'Un jour de repos laisse au corps le temps de s’adapter.';
  return `${reason} Cette séance sert à ${session.purpose}.`.trim();
}

/** Programme conservé dans le compte. */
export interface CoachAdvice {
  date: DayKey;
  /** Modèle utilisé. */
  model: string;
  summary: string;
  days: (PlannedDay & { why: string; isFromModel: boolean })[];
}
