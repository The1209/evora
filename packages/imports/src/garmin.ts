import type { Collector } from './collector';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const read = (value: unknown, ...path: string[]) =>
  path.reduce<unknown>((item, key) => (isRecord(item) ? item[key] : undefined), value);
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
const list = (value: unknown) => (Array.isArray(value) ? value : []);
const minutes = (value: unknown) => Math.round((number(value) ?? 0) / 60);

/** `2024-05-01`, ou `May 1, 2024 12:00:00 AM` dans les exports anciens. */
function toDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const time = Date.parse(`${value} UTC`);
  return Number.isNaN(time) ? null : new Date(time).toISOString().slice(0, 10);
}

/** Garmin écrit l'heure UTC sans indiquer le fuseau. */
function toInstant(value: unknown): string | null {
  const time =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Date.parse(/z$/i.test(value) ? value : `${value}Z`)
        : NaN;
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export const isGarminWellnessFile = (name: string) =>
  /sleepData|UDSFile|healthStatusData/i.test(name) && /\.json$/i.test(name);

/**
 * Suivi quotidien de l'archive « Exporter vos données » de Garmin. Son format n'est pas documenté :
 * tout champ absent ou inattendu donne une valeur absente, jamais une valeur devinée.
 */
export function readGarminWellness(json: unknown, collector: Collector) {
  let count = 0;
  for (const item of list(json)) {
    const date = toDay(read(item, 'calendarDate'));
    if (!date) continue;
    const startAt = toInstant(read(item, 'sleepStartTimestampGMT'));
    const endAt = toInstant(read(item, 'sleepEndTimestampGMT'));
    if (startAt && endAt) {
      const slept = ['deepSleepSeconds', 'lightSleepSeconds', 'remSleepSeconds'];
      if (!slept.some((key) => number(read(item, key)))) continue;
      collector.add('garmin', {
        kind: 'night',
        key: date,
        data: {
          date,
          startAt,
          endAt,
          sourceScore: number(read(item, 'sleepScores', 'overallScore')),
          minutes: {
            deep: minutes(read(item, 'deepSleepSeconds')),
            light: minutes(read(item, 'lightSleepSeconds')),
            rem: minutes(read(item, 'remSleepSeconds')),
            asleep: 0,
            awake: minutes(read(item, 'awakeSleepSeconds')),
          },
          awakenings: number(read(item, 'awakeCount')),
          segments: [],
          averageHeartRate: number(read(item, 'spo2SleepSummary', 'averageHR')),
          respirationRate: number(read(item, 'averageRespiration')),
          oxygenSaturation: number(read(item, 'spo2SleepSummary', 'averageSPO2')),
          napMinutes: null,
        },
      });
      count += 1;
      continue;
    }
    const hrv = list(read(item, 'metrics')).find((metric) => read(metric, 'type') === 'HRV');
    const stress = list(read(item, 'allDayStress', 'aggregatorList')).find(
      (entry) => read(entry, 'type') === 'TOTAL',
    );
    const battery = (type: string) =>
      number(
        read(
          list(read(item, 'bodyBattery', 'bodyBatteryStatList')).find(
            (entry) => read(entry, 'bodyBatteryStatType') === type,
          ),
          'statsValue',
        ),
      );
    const values = {
      steps: number(read(item, 'totalSteps')),
      activeKcal: number(read(item, 'activeKilocalories')),
      restingKcal: number(read(item, 'bmrKilocalories')),
      restingHeartRate:
        number(read(item, 'currentDayRestingHeartRate')) || number(read(item, 'restingHeartRate')),
      hrvMs: number(read(hrv, 'value')),
      stress: number(read(stress, 'averageStressLevel')),
      bodyBatteryMax: battery('HIGHEST'),
      bodyBatteryMin: battery('LOWEST'),
    };
    if (Object.values(values).every((value) => value === null)) continue;
    collector.addToDay('garmin', date, values);
    count += 1;
  }
  if (!count && list(json).length) throw new Error('Aucune mesure reconnue');
}
