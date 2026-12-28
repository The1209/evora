import { list, minutes, number, read, sportFromLabel, text, toInstant } from '@health/imports';
import type { DayKey, SleepSegment, SleepStage } from '@health/types';
import type { ProviderClient } from './client';
import type { Provider } from './provider';
import { addNight, dayAfter } from './records';

const PHASES: Record<string, SleepStage> = { 1: 'deep', 2: 'light', 3: 'rem', 4: 'awake' };
const PHASE_MINUTES = 5;

async function readAll(
  client: ProviderClient,
  name: string,
  { from, to }: { from: DayKey; to: DayKey },
): Promise<unknown[]> {
  const documents: unknown[] = [];
  let nextToken = '';
  do {
    const page = await client.json(`/v2/usercollection/${name}`, {
      query: {
        start_date: from,
        end_date: dayAfter(to),
        ...(nextToken && { next_token: nextToken }),
      },
    });
    documents.push(...list(read(page, 'data')));
    nextToken = text(read(page, 'next_token')) ?? '';
  } while (nextToken);
  return documents;
}

/** Un caractère par tranche de cinq minutes ; les tranches identiques se rejoignent. */
function readPhases(phases: string): SleepSegment[] {
  const segments: SleepSegment[] = [];
  [...phases].forEach((code, index) => {
    const stage = PHASES[code];
    if (!stage) return;
    const last = segments.at(-1);
    const startMinute = index * PHASE_MINUTES;
    if (last?.stage === stage && last.startMinute + last.durationMinutes === startMinute) {
      last.durationMinutes += PHASE_MINUTES;
    } else segments.push({ stage, startMinute, durationMinutes: PHASE_MINUTES });
  });
  return segments;
}

/** API Oura v2. Référence : cloud.ouraring.com/v2/docs. */
export const oura: Provider = {
  id: 'oura',
  baseUrl: 'https://api.ouraring.com',
  historyDays: 365,
  pacingMs: 200,
  auth: {
    kind: 'oauth',
    authorizeUrl: 'https://cloud.ouraring.com/oauth/authorize',
    tokenUrl: 'https://api.ouraring.com/oauth/token',
    scope: 'daily workout',
    usesPkce: true,
    clientAuth: 'body',
  },
  steps: [
    {
      id: 'sleep',
      label: 'Sommeil',
      windowDays: 90,
      async run({ client, collector, ...range }) {
        const scores = new Map(
          (await readAll(client, 'daily_sleep', range)).map((item) => [
            read(item, 'day'),
            number(read(item, 'score')),
          ]),
        );
        for (const sleep of await readAll(client, 'sleep', range)) {
          const date = text(read(sleep, 'day'));
          const startAt = toInstant(read(sleep, 'bedtime_start'));
          const endAt = toInstant(read(sleep, 'bedtime_end'));
          if (read(sleep, 'type') !== 'long_sleep' || !date || !startAt || !endAt) continue;
          addNight(collector, 'oura', {
            date,
            startAt,
            endAt,
            sourceScore: scores.get(date) ?? null,
            minutes: {
              deep: minutes(read(sleep, 'deep_sleep_duration')),
              light: minutes(read(sleep, 'light_sleep_duration')),
              rem: minutes(read(sleep, 'rem_sleep_duration')),
              asleep: 0,
              awake: minutes(read(sleep, 'awake_time')),
            },
            segments: readPhases(text(read(sleep, 'sleep_phase_5_min')) ?? ''),
            averageHeartRate: number(read(sleep, 'average_heart_rate')) || null,
            respirationRate: number(read(sleep, 'average_breath')) || null,
          });
          collector.addToDay('oura', date, {
            hrvMs: number(read(sleep, 'average_hrv')) || null,
            // Oura appelle « fréquence au repos » la plus basse de la nuit.
            restingHeartRate: number(read(sleep, 'lowest_heart_rate')) || null,
          });
        }
      },
    },
    {
      id: 'activity',
      label: 'Activité quotidienne',
      windowDays: 90,
      async run({ client, collector, ...range }) {
        for (const day of await readAll(client, 'daily_activity', range)) {
          const date = text(read(day, 'day'));
          if (!date) continue;
          const activeKcal = number(read(day, 'active_calories'));
          const total = number(read(day, 'total_calories'));
          collector.addToDay('oura', date, {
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
      async run({ client, collector, ...range }) {
        for (const workout of await readAll(client, 'workout', range)) {
          const date = text(read(workout, 'day'));
          const startAt = toInstant(read(workout, 'start_datetime'));
          const endAt = toInstant(read(workout, 'end_datetime'));
          if (!date || !startAt || !endAt || endAt <= startAt) continue;
          collector.addActivity('oura', {
            sport: sportFromLabel(String(read(workout, 'activity') ?? '')),
            title: text(read(workout, 'label')) ?? undefined,
            date,
            startAt,
            durationSeconds: Math.round((Date.parse(endAt) - Date.parse(startAt)) / 1000),
            distanceMeters: number(read(workout, 'distance')) || null,
            elevationGainMeters: null,
            activeKcal: number(read(workout, 'calories')),
            averageHeartRate: null,
            maxHeartRate: null,
            vo2Max: null,
            heartRateHistogram: null,
          });
        }
      },
    },
  ],
};
