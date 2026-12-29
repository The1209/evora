import { sumNutrients } from '@health/analytics';
import { instantKey, list, number, read, sportFromLabel, text, toInstant } from '@health/imports';
import type { DayKey, Intake, SleepSegment, SleepStage } from '@health/types';
import { send, type ProviderClient } from './client';
import type { Provider, StepContext } from './provider';
import { addNight, dayAfter, localDay, NO_MINUTES } from './records';

const SOURCE = 'google-health';
const SCOPE = 'https://www.googleapis.com/auth/googlehealth';

/** `3600s` */
const seconds = (value: unknown) => {
  const parsed = Number(String(value ?? '').replace(/s$/, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

function toDay(date: unknown): DayKey | null {
  const [year, month, day] = ['year', 'month', 'day'].map((part) => number(read(date, part)));
  if (!year || !month || !day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function toCivil(day: DayKey) {
  const [year, month, date] = day.split('-').map(Number);
  return { date: { year, month, day: date } };
}

const dataPoints = (type: string) => `/v4/users/me/dataTypes/${type}/dataPoints`;

/** Total par jour civil, toutes sources réconciliées par Google. */
async function dailyTotals(
  { client, from, to }: StepContext,
  type: string,
  ...path: string[]
): Promise<Map<DayKey, number>> {
  const totals = new Map<DayKey, number>();
  const body = await client.json(`${dataPoints(type)}:dailyRollUp`, {
    json: { range: { start: toCivil(from), end: toCivil(dayAfter(to)) }, windowSizeDays: 1 },
  });
  for (const point of list(read(body, 'rollupDataPoints'))) {
    const date = toDay(read(point, 'civilStartTime', 'date'));
    const value = number(read(point, ...path));
    if (date && value !== null) totals.set(date, value);
  }
  return totals;
}

/** Toutes les pages d'une mesure, une seule fois chacune même si plusieurs applications l'ont envoyée. */
async function readPoints(
  client: ProviderClient,
  type: string,
  field: string,
  { from, to }: { from: DayKey; to: DayKey },
): Promise<unknown[]> {
  const points: unknown[] = [];
  let pageToken = '';
  do {
    const body = await client.json(`${dataPoints(type)}:reconcile`, {
      query: {
        filter: `${field} >= "${from}" AND ${field} < "${dayAfter(to)}"`,
        ...(pageToken && { pageToken }),
      },
    });
    points.push(...list(read(body, 'dataPoints')));
    pageToken = text(read(body, 'nextPageToken')) ?? '';
  } while (pageToken);
  return points;
}

const STAGES: Record<string, SleepStage> = {
  AWAKE: 'awake',
  RESTLESS: 'awake',
  LIGHT: 'light',
  DEEP: 'deep',
  REM: 'rem',
  ASLEEP: 'asleep',
};

/**
 * Google Health remplace l'API Fitbit et reçoit les mesures d'autres applications, dont RENPHO.
 * Référence : developers.google.com/health.
 */
export const googleHealth: Provider = {
  id: SOURCE,
  baseUrl: 'https://health.googleapis.com',
  historyDays: 365,
  pacingMs: 100,
  auth: {
    kind: 'oauth',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: ['activity_and_fitness', 'health_metrics_and_measurements', 'nutrition', 'sleep']
      .map((name) => `${SCOPE}.${name}.readonly`)
      .join(' '),
    usesPkce: true,
    // Sans `consent`, Google ne renvoie pas de jeton de renouvellement à la reconnexion.
    authorizeParams: { access_type: 'offline', prompt: 'consent' },
    clientAuth: 'body',
  },
  async revoke(fetch, _, { refreshToken, accessToken }) {
    await send(fetch, 'https://oauth2.googleapis.com/revoke', {
      form: { token: refreshToken ?? accessToken },
    });
  },
  steps: [
    {
      id: 'weight',
      label: 'Pesées',
      windowDays: 90,
      async run({ client, from, to, collector }) {
        const [weights, fats] = [
          await readPoints(client, 'weight', 'weight.sample_time.civil_time', { from, to }),
          await readPoints(client, 'body-fat', 'body_fat.sample_time.civil_time', { from, to }),
        ];
        const fatAt = fats.flatMap((point) => {
          const time = toInstant(read(point, 'bodyFat', 'sampleTime', 'physicalTime'));
          const percentage = number(read(point, 'bodyFat', 'percentage'));
          return time && percentage ? [{ time: Date.parse(time), percentage }] : [];
        });
        for (const point of weights) {
          const measuredAt = toInstant(read(point, 'weight', 'sampleTime', 'physicalTime'));
          const grams = number(read(point, 'weight', 'weightGrams'));
          if (!measuredAt || !grams) continue;
          const time = Date.parse(measuredAt);
          collector.add(SOURCE, {
            kind: 'body',
            key: instantKey(time),
            data: {
              date: localDay(measuredAt, seconds(read(point, 'weight', 'sampleTime', 'utcOffset'))),
              measuredAt,
              weightKg: grams / 1000,
              // Même passage sur la balance : les deux mesures arrivent ensemble.
              bodyFatPercent:
                fatAt.find((fat) => Math.abs(fat.time - time) <= 120_000)?.percentage ?? null,
              muscleMassKg: null,
              waterPercent: null,
              boneMassKg: null,
              visceralFat: null,
            },
          });
        }
      },
    },
    {
      id: 'steps',
      label: 'Pas',
      windowDays: 90,
      async run(context) {
        for (const [date, steps] of await dailyTotals(context, 'steps', 'steps', 'countSum')) {
          context.collector.addToDay(SOURCE, date, { steps });
        }
      },
    },
    {
      id: 'energy',
      label: 'Énergie dépensée',
      // Limite de Google pour `total-calories`.
      windowDays: 14,
      async run(context) {
        const active = await dailyTotals(
          context,
          'active-energy-burned',
          'activeEnergyBurned',
          'kcalSum',
        );
        const total = await dailyTotals(context, 'total-calories', 'totalCalories', 'kcalSum');
        for (const [date, activeKcal] of active) {
          const all = total.get(date);
          context.collector.addToDay(SOURCE, date, {
            activeKcal,
            restingKcal: all && all > activeKcal ? all - activeKcal : null,
          });
        }
      },
    },
    {
      id: 'heart',
      label: 'Cœur au repos',
      windowDays: 90,
      async run({ client, collector, ...range }) {
        for (const point of await readPoints(
          client,
          'daily-resting-heart-rate',
          'daily_resting_heart_rate.date',
          range,
        )) {
          const date = toDay(read(point, 'dailyRestingHeartRate', 'date'));
          const restingHeartRate = number(read(point, 'dailyRestingHeartRate', 'beatsPerMinute'));
          if (date && restingHeartRate) collector.addToDay(SOURCE, date, { restingHeartRate });
        }
        for (const point of await readPoints(
          client,
          'daily-heart-rate-variability',
          'daily_heart_rate_variability.date',
          range,
        )) {
          const date = toDay(read(point, 'dailyHeartRateVariability', 'date'));
          const hrvMs = number(
            read(point, 'dailyHeartRateVariability', 'averageHeartRateVariabilityMilliseconds'),
          );
          if (date && hrvMs) collector.addToDay(SOURCE, date, { hrvMs });
        }
      },
    },
    {
      id: 'sleep',
      label: 'Sommeil',
      windowDays: 90,
      async run({ client, collector, ...range }) {
        const field = 'sleep.interval.civil_end_time';
        for (const point of await readPoints(client, 'sleep', field, range)) {
          const sleep = read(point, 'sleep');
          const startAt = toInstant(read(sleep, 'interval', 'startTime'));
          const endAt = toInstant(read(sleep, 'interval', 'endTime'));
          if (!startAt || !endAt || read(sleep, 'metadata', 'nap') === true) continue;
          const segments = list(read(sleep, 'stages')).flatMap((item): SleepSegment[] => {
            const stage = STAGES[String(read(item, 'type'))];
            const from = toInstant(read(item, 'startTime'));
            const to = toInstant(read(item, 'endTime'));
            if (!stage || !from || !to) return [];
            const startMinute = (Date.parse(from) - Date.parse(startAt)) / 60_000;
            const durationMinutes = (Date.parse(to) - Date.parse(from)) / 60_000;
            return startMinute >= 0 && durationMinutes > 0
              ? [{ stage, startMinute, durationMinutes }]
              : [];
          });
          const totals = { ...NO_MINUTES };
          for (const item of list(read(sleep, 'summary', 'stagesSummary'))) {
            const stage = STAGES[String(read(item, 'type'))];
            if (stage) totals[stage] += number(read(item, 'minutes')) ?? 0;
          }
          if (Object.values(totals).every((value) => value === 0)) {
            for (const { stage, durationMinutes } of segments) totals[stage] += durationMinutes;
          }
          if (totals.deep + totals.light + totals.rem + totals.asleep === 0) continue;
          addNight(collector, SOURCE, {
            date: localDay(endAt, seconds(read(sleep, 'interval', 'endUtcOffset'))),
            startAt,
            endAt,
            minutes: totals,
            segments: segments.length <= 500 ? segments : [],
          });
        }
      },
    },
    {
      id: 'nutrition',
      label: 'Repas',
      windowDays: 90,
      async run({ client, collector, ...range }) {
        const field = 'nutrition_log.interval.civil_start_time';
        const days = new Map<DayKey, Intake>();
        for (const point of await readPoints(client, 'nutrition-log', field, range)) {
          const log = read(point, 'nutritionLog');
          const startAt = toInstant(read(log, 'interval', 'startTime'));
          const kcal = number(read(log, 'energy', 'kcal'));
          if (!startAt || kcal === null) continue;
          const offset = seconds(read(log, 'interval', 'startUtcOffset'));
          const date =
            toDay(read(log, 'interval', 'civilStartTime', 'date')) ?? localDay(startAt, offset);
          const nutrient = (name: string) =>
            number(
              read(
                list(read(log, 'nutrients')).find((item) => read(item, 'nutrient') === name),
                'quantity',
                'grams',
              ),
            );
          const food: Intake = {
            kcal,
            protein: nutrient('PROTEIN'),
            carbs: number(read(log, 'totalCarbohydrate', 'grams')) ?? nutrient('CARBOHYDRATES'),
            fat: number(read(log, 'totalFat', 'grams')),
            fiber: nutrient('DIETARY_FIBER'),
            sugar: nutrient('SUGAR'),
          };
          const total = days.get(date);
          days.set(date, total ? sumNutrients([total, food]) : food);
        }
        for (const [date, intake] of days) {
          // Google ne dit pas quelle application a noté le repas.
          collector.add(SOURCE, {
            kind: 'nutrition',
            key: date,
            data: { date, app: '', ...intake },
          });
        }
      },
    },
    {
      id: 'exercise',
      label: 'Séances',
      windowDays: 90,
      async run({ client, collector, ...range }) {
        const field = 'exercise.interval.civil_start_time';
        for (const point of await readPoints(client, 'exercise', field, range)) {
          const exercise = read(point, 'exercise');
          const startAt = toInstant(read(exercise, 'interval', 'startTime'));
          const endAt = toInstant(read(exercise, 'interval', 'endTime'));
          if (!startAt || !endAt) continue;
          const elapsed = (Date.parse(endAt) - Date.parse(startAt)) / 1000;
          const durationSeconds = Math.round(seconds(read(exercise, 'activeDuration')) || elapsed);
          if (durationSeconds <= 0) continue;
          const metric = (name: string) => number(read(exercise, 'metricsSummary', name));
          const distance = metric('distanceMillimeters');
          const climb = metric('elevationGainMillimeters');
          collector.addActivity(SOURCE, {
            sport: sportFromLabel(String(read(exercise, 'exerciseType') ?? '')),
            title: text(read(exercise, 'displayName')) ?? undefined,
            date: localDay(startAt, seconds(read(exercise, 'interval', 'startUtcOffset'))),
            startAt,
            durationSeconds,
            distanceMeters: distance && distance / 1000,
            elevationGainMeters: climb === null ? null : climb / 1000,
            activeKcal: metric('caloriesKcal'),
            averageHeartRate: metric('averageHeartRateBeatsPerMinute') || null,
            maxHeartRate: null,
            vo2Max: metric('runVo2Max') || null,
            heartRateHistogram: null,
          });
        }
      },
    },
  ],
};
