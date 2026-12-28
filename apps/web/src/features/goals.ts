import {
  addDays,
  aggregate,
  goalProgress,
  inRange,
  linearTrend,
  mean,
  projectGoal,
  startOfWeek,
  sum,
  type Point,
  type Projection,
} from '@health/analytics';
import type { DayKey, Goal, GoalCadence } from '@health/types';
import type { Health } from '@/data/health';
import { comparableSeries, METRICS, metricSeries } from './metrics';

export const CADENCE_LABELS: Record<GoalCadence, string> = {
  trend: 'À long terme',
  daily: 'Moyenne quotidienne, 7 derniers jours',
  weekly: 'Cumul de la semaine',
  monthly: 'Cumul du mois',
};

export interface GoalStatus {
  current: number | null;
  progress: number;
  isReached: boolean;
  projection: Projection | null;
  /** Valeurs passées, à la granularité de l'objectif. */
  history: Point[];
}

export function evaluateGoal(health: Health, goal: Goal): GoalStatus {
  // Un cumul hebdomadaire ou mensuel compte la journée en cours ; une moyenne l'exclut.
  const isTotal = goal.cadence === 'weekly' || goal.cadence === 'monthly';
  const points = isTotal
    ? metricSeries(health, goal.metric)
    : comparableSeries(health, goal.metric);
  const { today } = health;
  const recent = (from: DayKey) => inRange(points, from, today).map((point) => point.value);

  if (goal.cadence === 'trend') {
    // Moyenne sur 7 jours : une pesée isolée ne valide ni n'invalide un objectif.
    const current = mean(recent(addDays(today, -6)));
    const start = goal.startValue ?? current;
    const history = aggregate(inRange(points, goal.startDate, today), 'week');
    if (current === null || start === null) {
      return { current, progress: 0, isReached: false, projection: null, history };
    }
    const projection = projectGoal(
      start,
      current,
      goal.target,
      linearTrend(inRange(points, addDays(today, -56), today)),
      today,
    );
    return {
      current,
      progress: goalProgress(start, current, goal.target),
      isReached: projection.status === 'reached',
      projection,
      history,
    };
  }

  const windowStart = {
    daily: addDays(today, -7),
    weekly: startOfWeek(today),
    monthly: `${today.slice(0, 7)}-01`,
  }[goal.cadence];
  const values = recent(windowStart).filter((value) => value !== null);
  const current = goal.cadence === 'daily' ? mean(values) : sum(values);
  const from = goal.cadence === 'monthly' ? addDays(today, -180) : addDays(today, -56);
  const history =
    goal.cadence === 'daily'
      ? aggregate(inRange(points, startOfWeek(from), today), 'week')
      : aggregate(
          inRange(
            points,
            goal.cadence === 'weekly' ? startOfWeek(from) : `${from.slice(0, 7)}-01`,
            today,
          ),
          goal.cadence === 'weekly' ? 'week' : 'month',
          'sum',
        );
  return {
    current,
    progress: current === null ? 0 : Math.min(100, Math.round((current / goal.target) * 100)),
    isReached: current !== null && current >= goal.target,
    projection: null,
    history,
  };
}

/** Combinaisons proposées à la création. */
export const GOAL_CHOICES: { metric: Goal['metric']; cadences: GoalCadence[] }[] = [
  { metric: 'weight', cadences: ['trend'] },
  { metric: 'bodyFat', cadences: ['trend'] },
  { metric: 'muscleMass', cadences: ['trend'] },
  { metric: 'sleepDuration', cadences: ['daily'] },
  { metric: 'hydration', cadences: ['daily'] },
  { metric: 'protein', cadences: ['daily'] },
  { metric: 'steps', cadences: ['daily'] },
  { metric: 'trainingMinutes', cadences: ['weekly', 'monthly'] },
  { metric: 'distance', cadences: ['weekly', 'monthly'] },
];

export const goalTitle = (goal: Goal) => METRICS[goal.metric].label;
