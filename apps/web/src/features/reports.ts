import {
  addDays,
  comparePeriods,
  diffDays,
  estimateRecovery,
  loadRatio,
  mean,
  secondsPerKilometer,
  startOfWeek,
  type PeriodComparison,
  type RecoveryEstimate,
} from '@health/analytics';
import type { Activity, DayKey, MetricId, Sport } from '@health/types';
import type { Health } from '@/data/health';
import { formatNumber, type Formatter } from '@/lib/format';
import { baseline, comparableSeries, METRICS, valueOn, type Baseline } from './metrics';

/**
 * Bilans rédigés par règles explicites à partir de calculs déterministes, sans modèle d'IA.
 * Changer une règle impose d'incrémenter la version.
 */
export const REPORT_RULES_VERSION = 'rules-1';

export interface ReportFact {
  metric: MetricId;
  value: number | null;
  baseline: Baseline | null;
  /** Écart notable par rapport à l'habitude (au moins un écart type). */
  status: 'better' | 'worse' | 'different' | 'usual' | 'unknown';
}

export interface DayReport {
  date: DayKey;
  headline: string;
  facts: ReportFact[];
  positives: string[];
  cautions: string[];
  advice: string[];
  missing: string[];
}

/** Sans habitude établie, « rien à signaler » serait trompeur. */
export const hasComparison = (report: DayReport) =>
  report.facts.some((fact) => fact.status !== 'unknown');
export const NO_COMPARISON =
  'Pas assez de mesures pour comparer : il faut au moins 14 jours d’historique.';

export function describeFact(health: Health, metric: MetricId, date: DayKey): ReportFact {
  const value = valueOn(health, metric, date);
  const reference = baseline(health, metric, date);
  if (value === null || !reference)
    return { metric, value, baseline: reference, status: 'unknown' };
  const z = (value - reference.mean) / (reference.deviation || 1);
  const { direction } = METRICS[metric];
  const status =
    Math.abs(z) < 1
      ? 'usual'
      : direction === 'neutral'
        ? 'different'
        : z > 0 === (direction === 'up')
          ? 'better'
          : 'worse';
  return { metric, value, baseline: reference, status };
}

function factSentence(fact: ReportFact, format: Formatter): string {
  const { label, quantity } = METRICS[fact.metric];
  const side = fact.value! > fact.baseline!.mean ? 'au-dessus' : 'en dessous';
  return `${label} : ${format.text(quantity, fact.value!)}, ${side} de votre habitude (${format.text(quantity, fact.baseline!.mean)}).`;
}

function sortFacts(facts: ReportFact[], format: Formatter) {
  const pick = (status: ReportFact['status']) =>
    facts.filter((fact) => fact.status === status).map((fact) => factSentence(fact, format));
  return {
    positives: pick('better'),
    cautions: pick('worse'),
    missing: facts.filter((fact) => fact.value === null).map((fact) => METRICS[fact.metric].label),
  };
}

export const RECOVERY_TEXT: Record<
  RecoveryEstimate['level'],
  { label: string; headline: string; advice: string }
> = {
  low: {
    label: 'Basse',
    headline: 'Journée plutôt propice au repos',
    advice: 'Privilégiez le repos, la marche ou la mobilité, et reportez les efforts intenses.',
  },
  moderate: {
    label: 'Dans la moyenne',
    headline: 'Une activité modérée semble adaptée',
    advice: 'Une séance en endurance, où vous pouvez tenir une conversation, semble adaptée.',
  },
  high: {
    label: 'Bonne',
    headline: 'Bonnes conditions pour un entraînement',
    advice: 'Une séance plus soutenue est envisageable si vos sensations le confirment.',
  },
};

export function morningReport(health: Health, date: DayKey, format: Formatter): DayReport {
  const facts = (['sleepDuration', 'sleepScore', 'restingHeartRate', 'hrv'] as const).map(
    (metric) => describeFact(health, metric, date),
  );
  const recovery = estimateRecovery(health.days, health.nights, date);
  const { positives, cautions, missing } = sortFacts(facts, format);
  const advice = [
    recovery
      ? RECOVERY_TEXT[recovery.level].advice
      : 'Sans mesure de récupération cette nuit, fiez-vous à vos sensations.',
  ];
  const ratio = loadRatio(health.days, date);
  if (ratio !== null && ratio > 1.3) {
    cautions.push(
      `Charge sportive des 7 derniers jours supérieure de ${formatNumber((ratio - 1) * 100)} % à votre moyenne sur 28 jours.`,
    );
    advice.push('Allégez la prochaine séance pour laisser la charge redescendre.');
  }
  const sleep = facts[0]!;
  if (sleep.status === 'worse') advice.push('Prévoyez un coucher plus tôt ce soir pour compenser.');
  return {
    date,
    headline: recovery
      ? RECOVERY_TEXT[recovery.level].headline
      : 'Récupération non estimable ce jour',
    facts,
    positives,
    cautions,
    advice,
    missing,
  };
}

/** `null` tant que la journée n'est pas terminée. */
export function eveningReport(health: Health, date: DayKey, format: Formatter): DayReport | null {
  const day = health.days.find((item) => item.date === date);
  if (!day || day.isPartial) return null;
  const facts = (
    ['energySpent', 'energyIntake', 'protein', 'hydration', 'steps', 'stress'] as const
  ).map((metric) => describeFact(health, metric, date));
  const { positives, cautions, missing } = sortFacts(facts, format);
  const [spent, intake, protein, hydration] = facts.map((fact) => fact.value);
  const advice: string[] = [];
  let headline = 'Journée enregistrée, apport alimentaire non saisi';
  if (spent != null && intake != null) {
    const balance = intake - spent;
    const isBalanced = Math.abs(balance) < spent * 0.1;
    headline = isBalanced
      ? 'Apports proches de la dépense estimée'
      : `Bilan énergétique estimé à ${format.delta('energy', balance)}`;
    if (balance < -spent * 0.25) {
      cautions.push(
        'Apport nettement inférieur à la dépense estimée. Répété, un tel écart nuit à la récupération.',
      );
      advice.push(
        'Ajoutez une collation ou une portion de féculents demain, surtout autour du sport.',
      );
    }
  }
  const weight = health.body.findLast((item) => item.date <= date)?.weightKg;
  if (protein != null && weight) {
    if (protein / weight >= 1.4)
      positives.push(`Protéines : ${formatNumber(protein / weight, 1)} g par kg de poids.`);
    else advice.push('Répartissez une portion de protéines à chaque repas.');
  }
  if (hydration != null && hydration < 1.6) {
    cautions.push(`Hydratation saisie : ${format.text('liters', hydration)}.`);
    advice.push("Gardez une gourde à portée de main et buvez avant d'avoir soif lors des séances.");
  }
  const sessions = health.activities.filter((activity) => activity.date === date);
  for (const session of sessions) {
    positives.push(
      `${session.title} : ${format.text('minutes', session.durationSeconds / 60)} d'activité.`,
    );
  }
  if ((day.alcoholUnits ?? 0) >= 3) {
    cautions.push(
      `${day.alcoholUnits} verres d'alcool déclarés : la récupération de la nuit peut en être affectée.`,
    );
  }
  if (advice.length === 0) advice.push('Rien de particulier à corriger : gardez le même rythme.');
  return { date, headline, facts, positives, cautions, advice, missing };
}

export type PeriodKind = 'week' | 'month' | 'quarter' | 'year';

export const PERIOD_LABELS: Record<PeriodKind, string> = {
  week: 'Semaine',
  month: 'Mois',
  quarter: 'Trimestre',
  year: 'Année',
};

export interface PeriodRange {
  from: DayKey;
  to: DayKey;
}

function monthStart(day: DayKey, offset: number): DayKey {
  const index = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + offset;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** Période civile, `offset` 0 pour celle en cours, −1 pour la précédente. */
export function calendarPeriod(kind: PeriodKind, today: DayKey, offset: number): PeriodRange {
  if (kind === 'week') {
    const from = addDays(startOfWeek(today), offset * 7);
    return { from, to: addDays(from, 6) };
  }
  const size = { month: 1, quarter: 3, year: 12 }[kind];
  const month = Number(today.slice(5, 7)) - 1;
  const from = monthStart(today, -(month % size) + offset * size);
  return { from, to: addDays(monthStart(from, size), -1) };
}

export interface PeriodReport extends PeriodRange {
  /** Dernier jour réellement comparé. */
  comparedTo: DayKey;
  isOngoing: boolean;
  days: number;
  rows: { metric: MetricId; comparison: PeriodComparison }[];
}

const PERIOD_METRICS: MetricId[] = [
  'sleepDuration',
  'recovery',
  'restingHeartRate',
  'hrv',
  'trainingMinutes',
  'trainingLoad',
  'energySpent',
  'energyIntake',
  'weight',
  'bodyFat',
];

/** Moyennes quotidiennes comparées à la durée équivalente qui précède. `null` sans jour complet. */
export function periodReport(health: Health, range: PeriodRange): PeriodReport | null {
  const lastComplete = health.days.findLast((day) => !day.isPartial)!.date;
  const comparedTo = range.to < lastComplete ? range.to : lastComplete;
  if (comparedTo < range.from || range.from < health.days[0]!.date) return null;
  return {
    ...range,
    comparedTo,
    isOngoing: comparedTo < range.to,
    days: diffDays(range.from, comparedTo) + 1,
    rows: PERIOD_METRICS.map((metric) => ({
      metric,
      comparison: comparePeriods(comparableSeries(health, metric), range.from, comparedTo),
    })),
  };
}

export interface ActivityReport {
  headline: string;
  details: string[];
  similar: Activity[];
  records: string[];
}

const usesPace = (sport: Sport) => ['run', 'trail', 'hike', 'walk'].includes(sport);

/** Compare une séance à celles du même sport, de durée proche, sur les 120 jours précédents. */
export function activityReport(
  health: Health,
  activity: Activity,
  format: Formatter,
): ActivityReport {
  const earlier = health.activities.filter(
    (item) => item.sport === activity.sport && item.date < activity.date,
  );
  const similar = earlier.filter(
    (item) =>
      item.date >= addDays(activity.date, -120) &&
      Math.abs(item.durationSeconds - activity.durationSeconds) <= activity.durationSeconds * 0.35,
  );
  const details: string[] = [];
  const zones = activity.zoneSeconds;
  const intense = zones ? (zones[3] + zones[4]) / activity.durationSeconds : null;
  const headline =
    intense === null
      ? 'Séance enregistrée'
      : intense > 0.25
        ? 'Séance intense'
        : intense > 0.08
          ? 'Séance soutenue'
          : 'Séance à intensité maîtrisée';
  if (intense !== null)
    details.push(`${formatNumber(intense * 100)} % du temps passé dans les zones 4 et 5.`);

  if (similar.length < 3) {
    details.push('Moins de trois séances comparables : pas de comparaison fiable.');
  } else {
    const pace = secondsPerKilometer(activity);
    const usualPace = mean(similar.map(secondsPerKilometer));
    if (pace && usualPace) {
      const difference = ((usualPace - pace) / usualPace) * 100;
      const unit = usesPace(activity.sport)
        ? `${format.pace(pace)} contre ${format.pace(usualPace)}`
        : `${format.speed(1000 / pace)} contre ${format.speed(1000 / usualPace)}`;
      details.push(
        Math.abs(difference) < 2
          ? `Allure conforme à vos ${similar.length} séances comparables : ${unit} en moyenne.`
          : `${difference > 0 ? 'Plus rapide' : 'Plus lent'} de ${formatNumber(Math.abs(difference))} % que vos ${similar.length} séances comparables : ${unit} en moyenne.`,
      );
    }
    const usualHeart = mean(similar.map((item) => item.averageHeartRate));
    if (activity.averageHeartRate && usualHeart) {
      const gap = Math.round(activity.averageHeartRate - usualHeart);
      details.push(
        Math.abs(gap) <= 3
          ? 'Fréquence cardiaque moyenne habituelle pour ce type de séance.'
          : `Fréquence cardiaque moyenne ${gap > 0 ? 'supérieure' : 'inférieure'} de ${Math.abs(gap)} bpm à l'habitude.`,
      );
    }
  }
  if (activity.trainingLoad !== null) {
    details.push(
      activity.trainingLoad > 200
        ? 'Charge élevée : un à deux jours plus légers semblent raisonnables.'
        : activity.trainingLoad > 110
          ? 'Charge modérée : évitez deux séances de ce niveau à la suite.'
          : 'Charge légère : peu d’effet attendu sur la récupération du lendemain.',
    );
  }

  const records: string[] = [];
  if (earlier.length >= 5) {
    const beats = (pick: (item: Activity) => number | null) => {
      const value = pick(activity);
      return value !== null && earlier.every((item) => (pick(item) ?? 0) < value);
    };
    if (beats((item) => item.distanceMeters)) records.push('Plus longue distance');
    if (beats((item) => item.elevationGainMeters)) records.push('Plus grand dénivelé');
    if (beats((item) => item.durationSeconds)) records.push('Plus longue durée');
  }
  return { headline, details, similar, records };
}
