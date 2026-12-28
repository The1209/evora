import type { HealthDataset, HealthRecord, SourceId } from '@health/types';
import { buildActivitySamples } from './activities';

/** Convertit le jeu de test en mesures importées, pour remplir un compte par l'API. */
export function toImports(dataset: HealthDataset): { source: SourceId; records: HealthRecord[] }[] {
  const { maxHeartRate } = dataset.profile;
  const garmin: HealthRecord[] = [
    ...dataset.days.map((day): HealthRecord => {
      const { isPartial: _p, trainingLoad: _t, hydrationMl: _h, alcoholUnits: _a, ...data } = day;
      return { kind: 'daily', key: day.date, data };
    }),
    ...dataset.nights.map(({ source: _source, ...data }): HealthRecord => ({
      kind: 'night',
      key: data.date,
      data,
    })),
  ];
  for (const activity of dataset.activities) {
    const {
      id: _id,
      source: _source,
      duplicateSources: _duplicates,
      zoneSeconds,
      trainingLoad: _load,
      ...data
    } = activity;
    const heartRateHistogram =
      zoneSeconds?.map((seconds, zone): [number, number] => [
        Math.round(maxHeartRate * (0.55 + zone / 10)),
        Math.round(seconds),
      ]) ?? null;
    const key = data.externalId;
    garmin.push({ kind: 'activity', key, data: { ...data, heartRateHistogram } });
    const samples = buildActivitySamples(activity);
    if (samples.length) garmin.push({ kind: 'samples', key, data: samples });
  }
  const renpho = dataset.body.map(({ source: _source, id: _id, ...data }): HealthRecord => ({
    kind: 'body',
    key: data.date,
    data,
  }));
  return [
    { source: 'garmin', records: garmin },
    { source: 'renpho', records: renpho },
  ];
}
