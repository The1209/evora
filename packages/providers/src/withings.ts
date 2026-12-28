import { dayKeyInTimeZone } from '@health/analytics';
import { instantKey, list, minutes, number, read, text } from '@health/imports';
import type { Sport } from '@health/types';
import { ProviderError, type ProviderClient } from './client';
import type { Provider } from './provider';
import { addNight, dayAfter } from './records';

const MEASURES = { weight: 1, fat: 6, muscle: 76, water: 77, bone: 88, visceral: 170 };

const SPORTS: Record<number, Sport> = {
  1: 'walk',
  2: 'run',
  3: 'hike',
  5: 'ride',
  6: 'ride',
  7: 'swim',
  16: 'strength',
  20: 'team',
  21: 'team',
  22: 'team',
  23: 'team',
  24: 'team',
  34: 'ski',
  35: 'ski',
  192: 'team',
  193: 'team',
  194: 'team',
  306: 'walk',
  307: 'run',
  308: 'ride',
  498: 'trail',
  518: 'ride',
  523: 'ride',
  524: 'ride',
  525: 'ride',
  526: 'ride',
  529: 'ski',
  530: 'ski',
  547: 'ride',
  559: 'walk',
  566: 'walk',
  585: 'team',
  588: 'hike',
};

/** Withings répond toujours 200 : le vrai résultat est dans `status`. */
function unwrap(body: unknown): unknown {
  const status = read(body, 'status');
  if (status === 0) return read(body, 'body');
  if (status === 601) throw new ProviderError('rate_limited', 120);
  if (status === 401 || (typeof status === 'number' && status >= 100 && status <= 200)) {
    throw new ProviderError('expired');
  }
  throw new ProviderError('unexpected');
}

async function readAll(
  client: ProviderClient,
  path: string,
  field: string,
  params: Record<string, string>,
): Promise<{ items: unknown[]; timeZone: string | null }> {
  const items: unknown[] = [];
  let offset: number | null = null;
  let timeZone: string | null = null;
  do {
    const page: unknown = await client.json(path, {
      form: { ...params, ...(offset !== null && { offset: String(offset) }) },
    });
    items.push(...list(read(page, field)));
    timeZone ??= text(read(page, 'timezone'));
    offset = read(page, 'more') ? number(read(page, 'offset')) : null;
  } while (offset);
  return { items, timeZone };
}

const toIso = (seconds: number) => new Date(seconds * 1000).toISOString();

/** API publique Withings. Référence : developer.withings.com. */
export const withings: Provider = {
  id: 'withings',
  baseUrl: 'https://wbsapi.withings.net',
  historyDays: 365,
  pacingMs: 600,
  unwrap,
  auth: {
    kind: 'oauth',
    authorizeUrl: 'https://account.withings.com/oauth2_user/authorize2',
    tokenUrl: 'https://wbsapi.withings.net/v2/oauth2',
    scope: 'user.metrics,user.activity',
    tokenParams: { action: 'requesttoken' },
    clientAuth: 'body',
  },
  steps: [
    {
      id: 'weight',
      label: 'Pesées',
      windowDays: 365,
      async run({ client, from, to, timeZone: localZone, collector }) {
        const { items, timeZone } = await readAll(client, '/measure', 'measuregrps', {
          action: 'getmeas',
          meastypes: Object.values(MEASURES).join(','),
          category: '1',
          startdate: String(Date.parse(`${from}T00:00:00Z`) / 1000),
          enddate: String(Date.parse(`${dayAfter(to)}T00:00:00Z`) / 1000),
        });
        for (const group of items) {
          const time = number(read(group, 'date'));
          // 1 : mesure que la balance hésite à attribuer entre plusieurs personnes.
          if (!time || read(group, 'attrib') === 1) continue;
          const values = new Map(
            list(read(group, 'measures')).flatMap((measure): [unknown, number][] => {
              const value = number(read(measure, 'value'));
              const unit = read(measure, 'unit');
              return value === null || typeof unit !== 'number'
                ? []
                : [[read(measure, 'type'), Number((value * 10 ** unit).toFixed(3))]];
            }),
          );
          const weightKg = values.get(MEASURES.weight);
          if (!weightKg) continue;
          const waterKg = values.get(MEASURES.water);
          const measuredAt = toIso(time);
          collector.add('withings', {
            kind: 'body',
            key: instantKey(time * 1000),
            data: {
              date: dayKeyInTimeZone(measuredAt, timeZone ?? localZone),
              measuredAt,
              weightKg,
              bodyFatPercent: values.get(MEASURES.fat) ?? null,
              muscleMassKg: values.get(MEASURES.muscle) ?? null,
              waterPercent: waterKg ? (100 * waterKg) / weightKg : null,
              boneMassKg: values.get(MEASURES.bone) ?? null,
              visceralFat: values.get(MEASURES.visceral) ?? null,
            },
          });
        }
      },
    },
    {
      id: 'sleep',
      label: 'Sommeil',
      windowDays: 90,
      async run({ client, from, to, collector }) {
        const { items } = await readAll(client, '/v2/sleep', 'series', {
          action: 'getsummary',
          startdateymd: from,
          enddateymd: to,
          data_fields:
            'deepsleepduration,lightsleepduration,remsleepduration,asleepduration,wakeupduration,wakeupcount,hr_average,rr_average,sleep_score',
        });
        for (const night of items) {
          const date = text(read(night, 'date'));
          const start = number(read(night, 'startdate'));
          const end = number(read(night, 'enddate'));
          if (!date || !start || !end) continue;
          const data = read(night, 'data');
          const stages = {
            deep: minutes(read(data, 'deepsleepduration')),
            light: minutes(read(data, 'lightsleepduration')),
            rem: minutes(read(data, 'remsleepduration')),
          };
          const isDetailed = stages.deep + stages.light + stages.rem > 0;
          addNight(collector, 'withings', {
            date,
            startAt: toIso(start),
            endAt: toIso(end),
            sourceScore: number(read(data, 'sleep_score')) || null,
            minutes: {
              ...stages,
              asleep: isDetailed ? 0 : minutes(read(data, 'asleepduration')),
              awake: minutes(read(data, 'wakeupduration')),
            },
            awakenings: number(read(data, 'wakeupcount')),
            averageHeartRate: number(read(data, 'hr_average')) || null,
            respirationRate: number(read(data, 'rr_average')) || null,
          });
        }
      },
    },
    {
      id: 'activity',
      label: 'Activité quotidienne',
      windowDays: 90,
      async run({ client, from, to, collector }) {
        const { items } = await readAll(client, '/v2/measure', 'activities', {
          action: 'getactivity',
          startdateymd: from,
          enddateymd: to,
          data_fields: 'steps,calories,totalcalories',
        });
        for (const day of items) {
          const date = text(read(day, 'date'));
          if (!date) continue;
          const activeKcal = number(read(day, 'calories'));
          const total = number(read(day, 'totalcalories'));
          collector.addToDay('withings', date, {
            steps: number(read(day, 'steps')),
            activeKcal,
            restingKcal:
              total && activeKcal !== null && total > activeKcal ? total - activeKcal : null,
          });
        }
      },
    },
    {
      id: 'workouts',
      label: 'Séances',
      windowDays: 90,
      async run({ client, from, to, timeZone, collector }) {
        const { items } = await readAll(client, '/v2/measure', 'series', {
          action: 'getworkouts',
          startdateymd: from,
          enddateymd: to,
          data_fields: 'calories,distance,hr_average,hr_max',
        });
        for (const workout of items) {
          const start = number(read(workout, 'startdate'));
          const end = number(read(workout, 'enddate'));
          if (!start || !end || end <= start) continue;
          const startAt = toIso(start);
          const data = read(workout, 'data');
          collector.addActivity('withings', {
            sport: SPORTS[number(read(workout, 'category')) ?? 0] ?? 'other',
            date: dayKeyInTimeZone(startAt, text(read(workout, 'timezone')) ?? timeZone),
            startAt,
            durationSeconds: end - start,
            distanceMeters: number(read(data, 'distance')) || null,
            // Withings compte des étages, pas des mètres.
            elevationGainMeters: null,
            activeKcal: number(read(data, 'calories')),
            averageHeartRate: number(read(data, 'hr_average')) || null,
            maxHeartRate: number(read(data, 'hr_max')) || null,
            vo2Max: null,
            heartRateHistogram: null,
          });
        }
      },
    },
  ],
};
