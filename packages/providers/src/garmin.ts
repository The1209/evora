import {
  instantKey,
  list,
  minutes,
  number,
  read,
  sportFromLabel,
  text,
  toInstant,
} from '@health/imports';
import { ProviderError, send } from './client';
import type { Provider } from './provider';
import { addNight, readActivityFile } from './records';

const BASE_URL = 'https://personal.connectapi.garmin.com';
const PAGE_SIZE = 99;

/**
 * Garmin annonce des kilogrammes, mais Garmin Connect enregistre des grammes. Aucun poids humain ne
 * dépasse 500 kg : au-delà, la valeur est en grammes.
 */
function kilograms(value: unknown): number | null {
  const weight = number(value) || null;
  return weight && weight > 500 ? weight / 1000 : weight;
}

/**
 * API personnelle de Garmin : l'utilisateur crée une clé dans son compte Garmin Connect. La clé
 * s'échange contre un jeton de 24 heures. Référence : developer.garmin.com/gc-developer-program.
 */
export const garmin: Provider = {
  id: 'garmin',
  baseUrl: BASE_URL,
  historyDays: 365,
  pacingMs: 1000,
  auth: {
    kind: 'api-key',
    async exchange(fetch, apiKey) {
      const response = await send(
        fetch,
        `${BASE_URL}/personalapitoken-service/personal-api/personal-api-key/token`,
        { method: 'POST' },
        { authorization: `ApiKey ${apiKey}`, accept: '*/*' },
      );
      if (response.status === 429) throw new ProviderError('rate_limited');
      if (response.status >= 500) throw new ProviderError('unavailable');
      if (!response.ok) throw new ProviderError('invalid_credentials');
      const accessToken = (await response.text()).trim();
      if (!/^[\w.~+/=-]+$/.test(accessToken)) throw new ProviderError('unexpected');
      return { accessToken, refreshToken: null, expiresAt: Date.now() + 23 * 3_600_000 };
    },
  },
  steps: [
    {
      id: 'daily',
      label: 'Suivi quotidien',
      windowDays: 90,
      async run({ client, from, to, collector }) {
        const summaries = await client.json('/usersummary-service/v2/dailysummaries', {
          query: { startDate: from, endDate: to },
        });
        for (const day of list(read(summaries, 'data'))) {
          const date = text(read(day, 'calendarDate'));
          if (!date) continue;
          const values = {
            steps: number(read(day, 'movement', 'steps', 'value')),
            activeKcal: number(read(day, 'calories', 'burnedActive')),
            restingKcal: number(read(day, 'calories', 'burnedResting')) || null,
            restingHeartRate: number(read(day, 'heartRate', 'restingValue')) || null,
            stress: number(read(day, 'stress', 'avgLevel')),
            bodyBatteryMax: number(read(day, 'bodyBattery', 'maxValue')),
            bodyBatteryMin: number(read(day, 'bodyBattery', 'minValue')),
          };
          if (Object.values(values).some((value) => value !== null)) {
            collector.addToDay('garmin', date, values);
          }
        }
      },
    },
    {
      id: 'sleep',
      label: 'Sommeil',
      windowDays: 28,
      async run({ client, from, to, collector }) {
        const nights = await client.json('/sleep-service/sleep/dailySleepSummariesByDate', {
          query: { startDate: from, endDate: to },
        });
        for (const night of list(nights)) {
          const date = text(read(night, 'calendarDate'));
          const startAt = toInstant(read(night, 'sleepStartTimestampGMT'));
          const endAt = toInstant(read(night, 'sleepEndTimestampGMT'));
          if (!date || !startAt || !endAt || !number(read(night, 'sleepTimeSeconds'))) continue;
          addNight(collector, 'garmin', {
            date,
            startAt,
            endAt,
            sourceScore: number(read(night, 'sleepScores', 'overall', 'value')),
            minutes: {
              deep: minutes(read(night, 'deepSleepSeconds')),
              light: minutes(read(night, 'lightSleepSeconds')),
              rem: minutes(read(night, 'remSleepSeconds')),
              asleep: minutes(read(night, 'unmeasurableSleepSeconds')),
              awake: minutes(read(night, 'awakeSleepSeconds')),
            },
            awakenings: number(read(night, 'awakeCount')),
            averageHeartRate: number(read(night, 'avgHeartRate')) || null,
            respirationRate: number(read(night, 'averageRespirationValue')) || null,
            oxygenSaturation: number(read(night, 'averageSpO2Value')) || null,
            napMinutes:
              number(read(night, 'napTimeSeconds')) === null
                ? null
                : minutes(read(night, 'napTimeSeconds')),
          });
        }
      },
    },
    {
      id: 'hrv',
      label: 'Variabilité cardiaque',
      windowDays: 28,
      async run({ client, from, to, collector }) {
        const summary = await client.json(`/hrv-service/hrv/daily/${from}/${to}`);
        for (const night of list(read(summary, 'hrvSummaries'))) {
          const date = text(read(night, 'calendarDate'));
          const hrvMs = number(read(night, 'lastNightAvg'));
          if (date && hrvMs) collector.addToDay('garmin', date, { hrvMs });
        }
      },
    },
    {
      id: 'weight',
      label: 'Pesées',
      windowDays: 90,
      async run({ client, from, to, collector }) {
        const range = await client.json(`/weight-service/weight/range/${from}/${to}`, {
          query: { includeAll: 'true' },
        });
        for (const day of list(read(range, 'dailyWeightSummaries'))) {
          const all = list(read(day, 'allWeightMetrics'));
          for (const item of all.length ? all : [read(day, 'latestWeight')]) {
            const date = text(read(item, 'calendarDate')) ?? text(read(day, 'summaryDate'));
            const measuredAt = toInstant(read(item, 'timestampGMT'));
            const weightKg = kilograms(read(item, 'weight'));
            if (!date || !measuredAt || !weightKg) continue;
            collector.add('garmin', {
              kind: 'body',
              key: instantKey(Date.parse(measuredAt)),
              data: {
                date,
                measuredAt,
                weightKg,
                bodyFatPercent: number(read(item, 'bodyFat')) || null,
                muscleMassKg: kilograms(read(item, 'muscleMass')),
                waterPercent: number(read(item, 'bodyWater')) || null,
                boneMassKg: kilograms(read(item, 'boneMass')),
                visceralFat: number(read(item, 'visceralFat')) || null,
              },
            });
          }
        }
      },
    },
    {
      id: 'activities',
      label: 'Séances',
      windowDays: 90,
      async run({ client, from, to, collector, addDetail }) {
        for (let start = 0; ; start += PAGE_SIZE) {
          const page = list(
            await client.json('/activitylist-service/activities/search/activities', {
              query: { start, limit: PAGE_SIZE, startDate: from, endDate: to },
            }),
          );
          for (const item of page) {
            const id = number(read(item, 'activityId'));
            const startAt = toInstant(read(item, 'startTimeGMT'));
            const localStart = text(read(item, 'startTimeLocal'));
            const seconds = number(read(item, 'duration'));
            if (!id || !startAt || !seconds) continue;
            const calories = number(read(item, 'calories'));
            const resting = number(read(item, 'bmrCalories')) ?? 0;
            collector.addActivity('garmin', {
              sport: sportFromLabel(String(read(item, 'activityType', 'typeKey') ?? '')),
              title: text(read(item, 'activityName')) ?? undefined,
              date: (localStart ?? startAt).slice(0, 10),
              startAt,
              durationSeconds: Math.round(seconds),
              distanceMeters: number(read(item, 'distance')) || null,
              elevationGainMeters: number(read(item, 'elevationGain')),
              // Garmin compte le métabolisme de repos dans le total de la séance.
              activeKcal: calories === null ? null : Math.max(0, calories - resting),
              averageHeartRate: number(read(item, 'averageHR')) || null,
              maxHeartRate: number(read(item, 'maxHR')) || null,
              vo2Max: number(read(item, 'vO2MaxValue')) || null,
              heartRateHistogram: null,
            });
            addDetail({ id: String(id), key: instantKey(Date.parse(startAt)) });
          }
          if (page.length < PAGE_SIZE) return;
        }
      },
    },
  ],
  async readDetail(client, { id }) {
    const bytes = await client.bytes(`/download-service/files/activity/${id}`);
    return bytes && readActivityFile(bytes);
  },
};
