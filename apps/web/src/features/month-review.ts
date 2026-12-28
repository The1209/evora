import { compareSamples, diffDays, inRange, type SampleComparison } from '@health/analytics';
import type { DayKey, Goal, MetricId } from '@health/types';
import type { Health } from '@/data/health';
import { formatDay, type Formatter } from '@/lib/format';
import { goalTitle } from './goals';
import { comparableSeries, METRICS } from './metrics';
import { calendarPeriod, type PeriodRange } from './reports';

/** Sous ce nombre de jours mesurés dans l'un des deux mois, aucune comparaison n'est faite. */
export const MIN_MONTH_DAYS = 10;

const REVIEW_METRICS: MetricId[] = [
  'sleepDuration',
  'sleepScore',
  'hrv',
  'restingHeartRate',
  'stress',
  'steps',
  'trainingMinutes',
  'weight',
  'energyIntake',
  'protein',
  'hydration',
  'alcohol',
];

/** Une piste par mesure en recul. Ce sont des habitudes à essayer, pas des explications. */
const NEXT_STEPS: Partial<Record<MetricId, string>> = {
  sleepDuration: 'Avancez votre coucher d’un quart d’heure, puis d’un autre la semaine suivante.',
  sleepScore: 'Gardez des heures de coucher et de lever proches, week-end compris.',
  hrv: 'Gardez au moins un jour facile entre deux séances intenses.',
  restingHeartRate: 'Placez une semaine plus légère si vous vous sentez fatigué.',
  stress: 'Réservez dix minutes calmes par jour, à heure fixe.',
  steps: 'Ajoutez une marche de quinze minutes après un repas.',
  trainingMinutes: 'Fixez d’avance le jour et l’heure de vos séances de la semaine.',
  distance: 'Fixez d’avance le jour et l’heure de vos séances de la semaine.',
  hydration: 'Gardez une gourde à portée de main.',
  protein: 'Prévoyez une source de protéines à chaque repas.',
  alcohol: 'Choisissez à l’avance vos jours sans alcool.',
  weight: 'Revoyez une seule habitude de repas à la fois, sans chercher un changement rapide.',
};

export interface ReviewRow extends SampleComparison {
  metric: MetricId;
  verdict: 'better' | 'worse' | 'different' | 'stable' | 'unknown';
}

export interface MonthReview extends PeriodRange {
  previous: PeriodRange;
  /** Le mois n'est pas terminé : le récapitulatif peut encore changer. */
  isOngoing: boolean;
  /** Au moins une mesure est comparable au mois précédent, ou un objectif est évaluable. */
  hasContent: boolean;
  rows: ReviewRow[];
  wentWell: string[];
  wentLessWell: string[];
  otherChanges: string[];
  nextSteps: string[];
}

function valuesIn(health: Health, metric: MetricId, { from, to }: PeriodRange) {
  return inRange(comparableSeries(health, metric), from, to).map(({ value }) => value);
}

/** Sens souhaitable : celui de l'objectif s'il existe, sinon celui de la mesure. */
function desiredDirection(goals: Goal[], metric: MetricId, previous: number | null) {
  const goal = goals.find((item) => item.metric === metric && item.cadence === 'trend');
  if (goal && previous !== null && previous !== goal.target) {
    return goal.target > previous ? 'up' : 'down';
  }
  return METRICS[metric].direction;
}

function readMetric(health: Health, metric: MetricId, month: PeriodRange, previous: PeriodRange) {
  const comparison = compareSamples(
    valuesIn(health, metric, month),
    valuesIn(health, metric, previous),
    // Quelques pesées suffisent : le poids varie lentement.
    METRICS[metric].category === 'body' ? 4 : MIN_MONTH_DAYS,
  );
  const { change } = comparison;
  const wanted = desiredDirection(health.goals, metric, comparison.previous);
  const verdict: ReviewRow['verdict'] =
    change === 'unknown' || change === 'stable'
      ? change
      : wanted === 'neutral'
        ? 'different'
        : change === wanted
          ? 'better'
          : 'worse';
  return { metric, ...comparison, verdict };
}

function rowSentence(row: ReviewRow, previous: PeriodRange, format: Formatter): string {
  const { label, quantity, category } = METRICS[row.metric];
  const unit = category === 'body' ? 'en moyenne' : 'par jour en moyenne';
  return `${label} : ${format.text(quantity, row.current!)} ${unit}, ${format.delta(quantity, row.current! - row.previous!)} par rapport à ${formatDay.month(previous.from)}.`;
}

/** Objectifs chiffrés du mois, ramenés à leur rythme. `null` si trop peu de jours sont mesurés. */
function readGoal(health: Health, goal: Goal, month: PeriodRange, days: number) {
  if (goal.cadence === 'trend' || goal.startDate > month.from) return null;
  const present = valuesIn(health, goal.metric, month).filter((value) => value !== null);
  if (present.length < MIN_MONTH_DAYS) return null;
  const total = present.reduce((sum, value) => sum + value, 0);
  const value =
    goal.cadence === 'daily'
      ? total / present.length
      : goal.cadence === 'weekly'
        ? (total / days) * 7
        : total;
  return { value, isReached: value >= goal.target };
}

const PACE: Record<Goal['cadence'], string> = {
  trend: '',
  daily: ' par jour en moyenne',
  weekly: ' par semaine en moyenne',
  monthly: ' sur le mois',
};

/** Récapitulatif d'un mois civil par règles explicites. `offset` 0 : mois en cours, −1 : précédent. */
export function monthReview(health: Health, offset: number, format: Formatter): MonthReview | null {
  const month = calendarPeriod('month', health.today, offset);
  const previous = calendarPeriod('month', health.today, offset - 1);
  const lastComplete = health.days.findLast((day) => !day.isPartial)?.date;
  if (!lastComplete || lastComplete < month.from || month.to < health.days[0]!.date) return null;
  const isOngoing = health.today <= month.to;
  const end = lastComplete < month.to ? lastComplete : month.to;
  const days = diffDays(month.from, end) + 1;

  const rows = REVIEW_METRICS.map((metric) => readMetric(health, metric, month, previous));
  const pick = (verdict: ReviewRow['verdict']) => rows.filter((row) => row.verdict === verdict);
  const sentences = (verdict: ReviewRow['verdict']) =>
    pick(verdict).map((row) => rowSentence(row, previous, format));

  const wentWell = sentences('better');
  const wentLessWell = sentences('worse');
  const toImprove = pick('worse').map(({ metric }) => metric);
  let goalsRead = 0;
  for (const goal of health.goals) {
    // Un cumul mensuel ne se juge qu'une fois le mois terminé.
    if (isOngoing && goal.cadence === 'monthly') continue;
    const result = readGoal(health, goal, month, days);
    if (!result) continue;
    goalsRead += 1;
    const { quantity } = METRICS[goal.metric];
    const sentence = `Objectif ${goalTitle(goal).toLowerCase()} ${result.isReached ? 'atteint' : 'non atteint'} : ${format.text(quantity, result.value)}${PACE[goal.cadence]}, pour ${format.text(quantity, goal.target)}.`;
    if (result.isReached) wentWell.push(sentence);
    else {
      wentLessWell.push(sentence);
      toImprove.unshift(goal.metric);
    }
  }

  // Trois pistes au plus : au-delà, aucune n'est tenue.
  const nextSteps = [
    ...new Set(toImprove.map((metric) => NEXT_STEPS[metric]).filter((step) => step !== undefined)),
  ].slice(0, 3);
  const hasContent = goalsRead > 0 || rows.some(({ verdict }) => verdict !== 'unknown');
  if (hasContent && !nextSteps.length) {
    nextSteps.push('Rien de particulier à corriger : gardez le même rythme.');
  }
  return {
    ...month,
    previous,
    isOngoing,
    hasContent,
    rows,
    wentWell,
    wentLessWell,
    otherChanges: sentences('different'),
    nextSteps,
  };
}

/** Mois à relire en ce moment : la première semaine le précédent, les trois derniers jours celui en cours. */
export function monthToReview(today: DayKey): -1 | 0 | null {
  if (Number(today.slice(8)) <= 7) return -1;
  return diffDays(today, calendarPeriod('month', today, 0).to) <= 3 ? 0 : null;
}
