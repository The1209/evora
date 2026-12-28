import type {
  Activity,
  BodyMeasurement,
  DailyNutrition,
  DailyRecord,
  DailySummary,
  DayKey,
  HealthDataset,
  Profile,
  SleepNight,
  SourceConnection,
  SourceId,
  StoredRecord,
} from '@health/types';
import { deduplicateActivities, edwardsLoad, heartRateZone } from './activities';
import { addDays, dayKeyInTimeZone, eachDay } from './dates';
import { sum } from './stats';

/** Ordre de préférence quand plusieurs sources mesurent la même chose. */
export const SOURCE_PRIORITY: SourceId[] = [
  'garmin',
  'whoop',
  'oura',
  'polar',
  'withings',
  'apple-health',
  'google-health',
  'renpho',
  'strava',
  'file',
];

const rank = (source: SourceId) => {
  const index = SOURCE_PRIORITY.indexOf(source);
  return index === -1 ? SOURCE_PRIORITY.length : index;
};
/** Sans mesure ancienne, l'interface propose quand même quelques semaines à parcourir. */
const MIN_DAYS = 60;

/** Jour sans aucune mesure. */
export const NO_MEASURE: Omit<DailyRecord, 'date'> = {
  steps: null,
  activeKcal: null,
  restingKcal: null,
  restingHeartRate: null,
  hrvMs: null,
  stress: null,
  bodyBatteryMax: null,
  bodyBatteryMin: null,
};

type Zones = [number, number, number, number, number];

export function zonesFromHistogram(
  histogram: readonly [number, number][] | null,
  maxHeartRate: number,
): Zones | null {
  if (!histogram?.length) return null;
  const zones: Zones = [0, 0, 0, 0, 0];
  for (const [heartRate, seconds] of histogram) {
    zones[heartRateZone(heartRate, maxHeartRate) - 1]! += seconds;
  }
  return zones;
}

const detail = (item: BodyMeasurement) =>
  Object.values(item).filter((value) => value !== null).length;

/** Même pesée reçue deux fois, par exemple de RENPHO et d'Apple Santé. */
function deduplicateBody(items: BodyMeasurement[]): BodyMeasurement[] {
  const kept: BodyMeasurement[] = [];
  for (const item of items.sort((a, b) => a.measuredAt.localeCompare(b.measuredAt))) {
    const previous = kept.at(-1);
    const isSame =
      previous &&
      previous.source !== item.source &&
      Date.parse(item.measuredAt) - Date.parse(previous.measuredAt) <= 120_000 &&
      Math.abs(item.weightKg - previous.weightKg) <= 0.15;
    if (!isSame) kept.push(item);
    // La balance détaille une composition qu'Apple Santé ne transmet pas toute.
    else if (detail(item) > detail(previous)) kept[kept.length - 1] = item;
  }
  return kept;
}

/**
 * Assemble les mesures importées. Chaque valeur vient d'une seule source, choisie par priorité ;
 * rien n'est additionné entre sources ni estimé pour combler un manque.
 */
export function assembleDataset({
  records,
  connections,
  profile,
  today,
}: {
  records: readonly StoredRecord[];
  connections: SourceConnection[];
  profile: Profile;
  today: DayKey;
}): HealthDataset {
  const ordered = [...records].sort((a, b) => rank(a.source) - rank(b.source));
  const daily = new Map<DayKey, DailyRecord>();
  const nights = new Map<DayKey, SleepNight>();
  const body: BodyMeasurement[] = [];
  const nutrition = new Map<DayKey, DailyNutrition>();
  const raw: Activity[] = [];
  const dailySources: HealthDataset['dailySources'] = {};
  for (const record of ordered) {
    const { source } = record;
    if (record.kind === 'samples' || record.data.date > today) continue;
    switch (record.kind) {
      case 'daily': {
        const merged = {
          ...(daily.get(record.data.date) ?? { ...NO_MEASURE, date: record.data.date }),
        };
        for (const key of Object.keys(NO_MEASURE) as (keyof typeof NO_MEASURE)[]) {
          if (record.data[key] === null) continue;
          const sources = (dailySources[key] ??= []);
          // Garmin mesure la VFC en RMSSD, Apple en SDNN : les mêler fausserait toute comparaison.
          if (key === 'hrvMs' && sources.length && sources[0] !== source) continue;
          if (!sources.includes(source)) sources.push(source);
          merged[key] ??= record.data[key];
        }
        daily.set(record.data.date, merged);
        break;
      }
      case 'night':
        if (!nights.has(record.data.date)) nights.set(record.data.date, { ...record.data, source });
        break;
      case 'nutrition':
        if (!nutrition.has(record.data.date)) {
          nutrition.set(record.data.date, { ...record.data, source });
        }
        break;
      case 'body':
        body.push({ ...record.data, source });
        break;
      case 'activity': {
        const { heartRateHistogram, ...data } = record.data;
        const zoneSeconds = zonesFromHistogram(heartRateHistogram, profile.maxHeartRate);
        raw.push({
          ...data,
          id: `${source}-${data.externalId}`,
          source,
          duplicateSources: [],
          zoneSeconds,
          trainingLoad: zoneSeconds && Math.round(edwardsLoad(zoneSeconds)),
        });
      }
    }
  }
  const activities = deduplicateActivities(raw, SOURCE_PRIORITY);
  const activitiesByDay = new Map<DayKey, Activity[]>();
  for (const activity of activities) {
    activitiesByDay.set(activity.date, [...(activitiesByDay.get(activity.date) ?? []), activity]);
  }
  const importDay = (connection: SourceConnection) =>
    dayKeyInTimeZone(connection.lastImportAt, profile.timeZone);

  const activitySources = new Set(raw.map((activity) => activity.source));
  const lastActivityImport = connections
    .filter((connection) => activitySources.has(connection.source))
    .map(importDay)
    .sort()
    .at(-1);
  const firstActivity = activities.at(-1);
  const trainingCoverage =
    firstActivity && lastActivityImport
      ? { from: firstActivity.date, to: lastActivityImport < today ? lastActivityImport : today }
      : null;

  const dailyProviders = new Set([
    ...Object.values(dailySources).flat(),
    ...[...nutrition.values()].map((item) => item.source),
  ]);
  // Le jour d'un export, la source n'avait compté qu'une partie des pas et de l'énergie.
  const partialDays = new Set([
    today,
    ...connections.filter(({ source }) => dailyProviders.has(source)).map(importDay),
  ]);
  const loadOn = (date: DayKey) => {
    const sessions = activitiesByDay.get(date);
    if (sessions) {
      const loads = sessions.map((activity) => activity.trainingLoad);
      return loads.every((load) => load !== null) ? sum(loads) : null;
    }
    const isCovered =
      trainingCoverage && date >= trainingCoverage.from && date <= trainingCoverage.to;
    return isCovered ? 0 : null;
  };

  const oldest = [
    addDays(today, 1 - MIN_DAYS),
    ...daily.keys(),
    ...nights.keys(),
    ...nutrition.keys(),
    ...body.map((item) => item.date),
    ...activitiesByDay.keys(),
  ].reduce((a, b) => (a < b ? a : b));
  return {
    today,
    profile,
    days: eachDay(oldest, today).map((date): DailySummary => {
      return {
        ...(daily.get(date) ?? NO_MEASURE),
        date,
        isPartial: partialDays.has(date),
        trainingLoad: loadOn(date),
        hydrationMl: null,
        alcoholUnits: null,
      };
    }),
    nights: [...nights.values()].sort((a, b) => a.date.localeCompare(b.date)),
    activities,
    body: deduplicateBody(body),
    connections,
    dailySources,
    trainingCoverage,
    nutrition: [...nutrition.values()].sort((a, b) => a.date.localeCompare(b.date)),
    meals: [],
    foods: [],
    labResults: [],
    bloodPressure: [],
    goals: [],
    symptoms: [],
    care: [],
  };
}
