import {
  activityTotals,
  addDays,
  estimateRecovery,
  inRange,
  mean,
  sleepMinutes,
  standardDeviation,
  type Point,
} from '@health/analytics';
import type { DailySummary, DayKey, MetricId } from '@health/types';
import type { Health } from '@/data/health';
import type { DataCategory } from '@/data/settings';
import type { Quantity } from '@/lib/format';

export interface MetricDefinition {
  id: MetricId;
  label: string;
  quantity: Quantity;
  category: DataCategory;
  /** Sens souhaitable en général. `neutral` : dépend du contexte ou de l'objectif. */
  direction: 'up' | 'down' | 'neutral';
  aggregation: 'mean' | 'sum';
  /** Cumulée au fil de la journée : la journée en cours n'est pas comparable. */
  isCumulative: boolean;
  source: string;
  /** Vrai si l'application calcule la valeur, faux si un appareil la fournit. */
  isEstimate: boolean;
  read: (health: Health) => Point[];
}

const daily = (pick: (day: DailySummary) => number | null) => (health: Health) =>
  health.days.map((day) => ({ date: day.date, value: pick(day) }));

/** Complète une série irrégulière : un jour sans mesure vaut `null`. */
function onEveryDay(health: Health, values: Map<DayKey, number | null>): Point[] {
  return health.days.map(({ date }) => ({ date, value: values.get(date) ?? null }));
}

const nightly = (pick: (night: Health['nights'][number]) => number | null) => (health: Health) =>
  onEveryDay(health, new Map(health.nights.map((night) => [night.date, pick(night)])));

const body = (pick: (item: Health['body'][number]) => number | null) => (health: Health) =>
  onEveryDay(health, new Map(health.body.map((item) => [item.date, pick(item)])));

const training =
  (pick: (totals: ReturnType<typeof activityTotals>) => number) => (health: Health) => {
    const byDay = new Map<DayKey, number>();
    for (const activity of health.activities) {
      byDay.set(activity.date, (byDay.get(activity.date) ?? 0) + pick(activityTotals([activity])));
    }
    return health.days.map(({ date }) => ({ date, value: byDay.get(date) ?? 0 }));
  };

type Options = Partial<
  Pick<MetricDefinition, 'aggregation' | 'isCumulative' | 'isEstimate' | 'direction'>
>;

function define(
  id: MetricId,
  label: string,
  quantity: Quantity,
  category: DataCategory,
  source: string,
  read: MetricDefinition['read'],
  options: Options = {},
): MetricDefinition {
  return {
    id,
    label,
    quantity,
    category,
    source,
    read,
    direction: 'neutral',
    aggregation: 'mean',
    isCumulative: false,
    isEstimate: false,
    ...options,
  };
}

const CUMULATIVE: Options = { isCumulative: true };

export const METRICS: Record<MetricId, MetricDefinition> = {
  weight: define(
    'weight',
    'Poids',
    'mass',
    'body',
    'RENPHO',
    body((item) => item.weightKg),
  ),
  bodyFat: define(
    'bodyFat',
    'Masse grasse',
    'percent',
    'body',
    'RENPHO',
    body((item) => item.bodyFatPercent),
  ),
  muscleMass: define(
    'muscleMass',
    'Masse musculaire',
    'mass',
    'body',
    'RENPHO',
    body((item) => item.muscleMassKg),
  ),
  sleepDuration: define(
    'sleepDuration',
    'Durée du sommeil',
    'hours',
    'sleep',
    'Garmin',
    nightly((night) => sleepMinutes(night) / 60),
    { direction: 'up' },
  ),
  sleepScore: define(
    'sleepScore',
    'Score de sommeil',
    'score',
    'sleep',
    'Garmin',
    nightly((night) => night.sourceScore),
    { direction: 'up' },
  ),
  hrv: define(
    'hrv',
    'Variabilité cardiaque',
    'milliseconds',
    'sleep',
    'Garmin',
    daily((day) => day.hrvMs),
    { direction: 'up' },
  ),
  restingHeartRate: define(
    'restingHeartRate',
    'Fréquence cardiaque au repos',
    'heartRate',
    'sleep',
    'Garmin',
    daily((day) => day.restingHeartRate),
    { direction: 'down' },
  ),
  nightHeartRate: define(
    'nightHeartRate',
    'Fréquence cardiaque nocturne',
    'heartRate',
    'sleep',
    'Garmin',
    nightly((night) => night.averageHeartRate),
    { direction: 'down' },
  ),
  stress: define(
    'stress',
    'Stress',
    'score',
    'sleep',
    'Garmin',
    daily((day) => day.stress),
    { direction: 'down' },
  ),
  recovery: define(
    'recovery',
    'Récupération',
    'score',
    'sleep',
    "Estimation de l'application",
    (health) =>
      health.days.map(({ date }) => ({
        date,
        value: estimateRecovery(health.days, health.nights, date)?.score ?? null,
      })),
    { direction: 'up', isEstimate: true },
  ),
  steps: define(
    'steps',
    'Pas',
    'count',
    'activity',
    'Garmin',
    daily((day) => day.steps),
    { direction: 'up', ...CUMULATIVE },
  ),
  energySpent: define(
    'energySpent',
    'Dépense énergétique',
    'energy',
    'activity',
    'Garmin',
    daily((day) =>
      day.activeKcal === null || day.restingKcal === null ? null : day.activeKcal + day.restingKcal,
    ),
    CUMULATIVE,
  ),
  energyIntake: define(
    'energyIntake',
    'Apport calorique',
    'energy',
    'nutrition',
    'Saisie manuelle',
    (health) =>
      health.days.map(({ date }) => ({ date, value: health.intakeByDay.get(date)?.kcal ?? null })),
    CUMULATIVE,
  ),
  protein: define(
    'protein',
    'Protéines',
    'grams',
    'nutrition',
    'Saisie manuelle',
    (health) =>
      health.days.map(({ date }) => ({
        date,
        value: health.intakeByDay.get(date)?.protein ?? null,
      })),
    CUMULATIVE,
  ),
  hydration: define(
    'hydration',
    'Hydratation',
    'liters',
    'nutrition',
    'Saisie manuelle',
    daily((day) => (day.hydrationMl === null ? null : day.hydrationMl / 1000)),
    CUMULATIVE,
  ),
  alcohol: define(
    'alcohol',
    'Alcool',
    'drinks',
    'nutrition',
    'Saisie manuelle',
    daily((day) => day.alcoholUnits),
    { direction: 'down', ...CUMULATIVE },
  ),
  trainingLoad: define(
    'trainingLoad',
    "Charge d'entraînement",
    'load',
    'activity',
    "Calcul d'après Garmin",
    daily((day) => day.trainingLoad),
    { aggregation: 'sum', isEstimate: true, ...CUMULATIVE },
  ),
  trainingMinutes: define(
    'trainingMinutes',
    'Temps de sport',
    'minutes',
    'activity',
    'Garmin',
    training((totals) => totals.durationSeconds / 60),
    { aggregation: 'sum', ...CUMULATIVE },
  ),
  distance: define(
    'distance',
    'Distance',
    'kilometers',
    'activity',
    'Garmin',
    training((totals) => totals.distanceMeters / 1000),
    { aggregation: 'sum', ...CUMULATIVE },
  ),
};

export const METRIC_LIST = Object.values(METRICS);

const cache = new WeakMap<Health, Map<MetricId, Point[]>>();

/** Série complète, journée en cours comprise. */
export function metricSeries(health: Health, id: MetricId): Point[] {
  let entries = cache.get(health);
  if (!entries) cache.set(health, (entries = new Map()));
  let points = entries.get(id);
  if (!points) entries.set(id, (points = METRICS[id].read(health)));
  return points;
}

/** Série comparable : la journée en cours est retirée pour les grandeurs cumulées. */
export function comparableSeries(health: Health, id: MetricId): Point[] {
  const points = metricSeries(health, id);
  if (!METRICS[id].isCumulative) return points;
  const partial = new Set(health.days.filter((day) => day.isPartial).map((day) => day.date));
  return points.filter((point) => !partial.has(point.date));
}

export function valueOn(health: Health, id: MetricId, date: DayKey): number | null {
  return metricSeries(health, id).find((point) => point.date === date)?.value ?? null;
}

/** Dernière mesure connue jusqu'à `date`, sur un mois au plus. */
export function latestUpTo(
  health: Health,
  id: MetricId,
  date: DayKey,
): { date: DayKey; value: number } | null {
  const point = inRange(metricSeries(health, id), addDays(date, -30), date).findLast(
    (item) => item.value !== null,
  );
  return point ? { date: point.date, value: point.value! } : null;
}

export interface Baseline {
  mean: number;
  deviation: number;
}

/** Habitude personnelle : 42 jours avant `date`, avec au moins 14 mesures. */
export function baseline(health: Health, id: MetricId, date: DayKey): Baseline | null {
  const values = inRange(comparableSeries(health, id), addDays(date, -42), addDays(date, -1))
    .map((point) => point.value)
    .filter((value) => value !== null);
  const deviation = standardDeviation(values);
  return values.length < 14 || deviation === null ? null : { mean: mean(values)!, deviation };
}
