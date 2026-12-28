import { addDays } from '@health/analytics';
import { list, minutes, number, read, sportFromLabel, text, toInstant } from '@health/imports';
import type { DayKey } from '@health/types';
import { send, type ProviderClient } from './client';
import type { Provider } from './provider';
import { addNight, dayAfter, localDay, parseOffset } from './records';

const BASE_URL = 'https://api.prod.whoop.com/developer';
const KCAL_PER_KJ = 1 / 4.184;

async function readAll(
  client: ProviderClient,
  path: string,
  from: DayKey,
  to: DayKey,
): Promise<unknown[]> {
  const records: unknown[] = [];
  let nextToken = '';
  do {
    const page = await client.json(path, {
      query: {
        limit: 25,
        start: `${from}T00:00:00.000Z`,
        end: `${dayAfter(to)}T00:00:00.000Z`,
        ...(nextToken && { nextToken }),
      },
    });
    records.push(...list(read(page, 'records')));
    nextToken = text(read(page, 'next_token')) ?? '';
  } while (nextToken);
  // `PENDING_SCORE` et `UNSCORABLE` n'ont pas encore, ou pas du tout, de valeurs.
  return records.filter((record) => read(record, 'score_state') === 'SCORED');
}

/** API WHOOP v2. Référence : developer.whoop.com. */
export const whoop: Provider = {
  id: 'whoop',
  baseUrl: BASE_URL,
  historyDays: 365,
  pacingMs: 650,
  auth: {
    kind: 'oauth',
    authorizeUrl: 'https://api.prod.whoop.com/oauth/oauth2/auth',
    tokenUrl: 'https://api.prod.whoop.com/oauth/oauth2/token',
    // Sans `offline`, WHOOP ne fournit pas de jeton de renouvellement.
    scope: 'offline read:recovery read:cycles read:sleep read:workout',
    refreshParams: { scope: 'offline' },
    clientAuth: 'body',
  },
  async revoke(fetch, _, { accessToken }) {
    await send(
      fetch,
      `${BASE_URL}/v2/user/access`,
      { method: 'DELETE' },
      { authorization: `Bearer ${accessToken}` },
    );
  },
  steps: [
    {
      id: 'recovery',
      label: 'Sommeil et récupération',
      windowDays: 90,
      async run({ client, from, to, collector }) {
        // Une récupération suit son sommeil : la veille évite d'en perdre une entre deux périodes.
        const sleeps = await readAll(client, '/v2/activity/sleep', addDays(from, -1), to);
        const recoveries = new Map(
          (await readAll(client, '/v2/recovery', from, to)).map((item) => [
            read(item, 'sleep_id'),
            item,
          ]),
        );
        const cycles = new Map(
          (await readAll(client, '/v2/cycle', addDays(from, -1), to)).map((item) => [
            read(item, 'id'),
            item,
          ]),
        );
        for (const sleep of sleeps) {
          const startAt = toInstant(read(sleep, 'start'));
          const endAt = toInstant(read(sleep, 'end'));
          if (!startAt || !endAt || read(sleep, 'nap') === true) continue;
          const date = localDay(endAt, parseOffset(read(sleep, 'timezone_offset')));
          const stage = (name: string) =>
            minutes(
              (number(read(sleep, 'score', 'stage_summary', `total_${name}_time_milli`)) ?? 0) /
                1000,
            );
          const recovery = recoveries.get(read(sleep, 'id'));
          addNight(collector, 'whoop', {
            date,
            startAt,
            endAt,
            sourceScore: number(read(sleep, 'score', 'sleep_performance_percentage')),
            minutes: {
              deep: stage('slow_wave_sleep'),
              light: stage('light_sleep'),
              rem: stage('rem_sleep'),
              asleep: 0,
              awake: stage('awake'),
            },
            awakenings: number(read(sleep, 'score', 'stage_summary', 'disturbance_count')),
            respirationRate: number(read(sleep, 'score', 'respiratory_rate')) || null,
            oxygenSaturation: number(read(recovery, 'score', 'spo2_percentage')) || null,
          });
          const values = {
            hrvMs: number(read(recovery, 'score', 'hrv_rmssd_milli')) || null,
            restingHeartRate: number(read(recovery, 'score', 'resting_heart_rate')) || null,
            // Le cycle WHOOP va d'un coucher au suivant : ses pas sont ceux du jour du réveil.
            steps: number(read(cycles.get(read(sleep, 'cycle_id')), 'step_count')),
          };
          if (Object.values(values).some((value) => value !== null)) {
            collector.addToDay('whoop', date, values);
          }
        }
      },
    },
    {
      id: 'workouts',
      label: 'Séances',
      windowDays: 90,
      async run({ client, from, to, collector }) {
        for (const workout of await readAll(client, '/v2/activity/workout', from, to)) {
          const startAt = toInstant(read(workout, 'start'));
          const endAt = toInstant(read(workout, 'end'));
          if (!startAt || !endAt || endAt <= startAt) continue;
          const score = (name: string) => number(read(workout, 'score', name));
          const energy = score('kilojoule');
          collector.addActivity('whoop', {
            sport: sportFromLabel(String(read(workout, 'sport_name') ?? '')),
            date: localDay(startAt, parseOffset(read(workout, 'timezone_offset'))),
            startAt,
            durationSeconds: Math.round((Date.parse(endAt) - Date.parse(startAt)) / 1000),
            distanceMeters: score('distance_meter') || null,
            elevationGainMeters: score('altitude_gain_meter'),
            activeKcal: energy === null ? null : energy * KCAL_PER_KJ,
            averageHeartRate: score('average_heart_rate') || null,
            maxHeartRate: score('max_heart_rate') || null,
            vo2Max: null,
            heartRateHistogram: null,
          });
        }
      },
    },
  ],
};
