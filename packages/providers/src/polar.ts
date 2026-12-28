import {
  list,
  instantKey,
  minutes,
  number,
  read,
  sportFromLabel,
  text,
  toInstant,
} from '@health/imports';
import { ProviderError, send } from './client';
import type { Provider } from './provider';
import { addNight, parseDuration, readActivityFile } from './records';

const BASE_URL = 'https://www.polaraccesslink.com';
/** Polar ne donne que les quatre dernières semaines. */
const HISTORY_DAYS = 28;

/**
 * Polar AccessLink v3. Les séances antérieures à la connexion ne sont pas transmises.
 * Référence : polar.com/accesslink-api.
 */
export const polar: Provider = {
  id: 'polar',
  baseUrl: BASE_URL,
  historyDays: HISTORY_DAYS,
  pacingMs: 300,
  auth: {
    kind: 'oauth',
    authorizeUrl: 'https://flow.polar.com/oauth2/authorization',
    tokenUrl: 'https://polarremote.com/v2/oauth2/token',
    scope: 'accesslink.read_all',
    clientAuth: 'basic',
  },
  async register(client) {
    try {
      await client.json('/v3/users', { json: { 'member-id': crypto.randomUUID() } });
    } catch (error) {
      // 409 : compte déjà enregistré lors d'une connexion précédente.
      if (!(error instanceof ProviderError && error.code === 'unexpected')) throw error;
    }
  },
  async revoke(fetch, _, { accessToken, accountId }) {
    if (!accountId) return;
    await send(
      fetch,
      `${BASE_URL}/v3/users/${encodeURIComponent(accountId)}`,
      { method: 'DELETE' },
      { authorization: `Bearer ${accessToken}` },
    );
  },
  steps: [
    {
      id: 'sleep',
      label: 'Sommeil et récupération',
      windowDays: HISTORY_DAYS + 1,
      async run({ client, collector }) {
        const recharges = new Map(
          list(read(await client.json('/v3/users/nightly-recharge'), 'recharges')).map((item) => [
            read(item, 'date'),
            item,
          ]),
        );
        for (const [date, recharge] of recharges) {
          const hrvMs = number(read(recharge, 'heart_rate_variability_avg')) || null;
          if (typeof date === 'string' && hrvMs) collector.addToDay('polar', date, { hrvMs });
        }
        for (const night of list(read(await client.json('/v3/users/sleep'), 'nights'))) {
          const date = text(read(night, 'date'));
          const startAt = toInstant(read(night, 'sleep_start_time'));
          const endAt = toInstant(read(night, 'sleep_end_time'));
          if (!date || !startAt || !endAt) continue;
          const recharge = recharges.get(date);
          addNight(collector, 'polar', {
            date,
            startAt,
            endAt,
            sourceScore: number(read(night, 'sleep_score')) || null,
            minutes: {
              deep: minutes(read(night, 'deep_sleep')),
              light: minutes(read(night, 'light_sleep')),
              rem: minutes(read(night, 'rem_sleep')),
              asleep: minutes(read(night, 'unrecognized_sleep_stage')),
              awake: minutes(read(night, 'total_interruption_duration')),
            },
            averageHeartRate: number(read(recharge, 'heart_rate_avg')) || null,
            respirationRate: number(read(recharge, 'breathing_rate_avg')) || null,
          });
        }
      },
    },
    {
      id: 'activity',
      label: 'Activité quotidienne',
      windowDays: HISTORY_DAYS + 1,
      async run({ client, from, to, collector }) {
        for (const day of list(
          await client.json('/v3/users/activities', { query: { from, to } }),
        )) {
          const date = text(read(day, 'start_time'))?.slice(0, 10);
          if (!date) continue;
          const activeKcal = number(read(day, 'active_calories'));
          const total = number(read(day, 'calories'));
          collector.addToDay('polar', date, {
            steps: number(read(day, 'steps')),
            activeKcal,
            restingKcal:
              total && activeKcal !== null && total > activeKcal ? total - activeKcal : null,
          });
        }
      },
    },
    {
      id: 'exercises',
      label: 'Séances',
      windowDays: HISTORY_DAYS + 1,
      async run({ client, collector, addDetail }) {
        for (const item of list(await client.json('/v3/exercises'))) {
          const id = text(read(item, 'id'));
          const localStart = text(read(item, 'start_time'));
          const offset = read(item, 'start_time_utc_offset');
          const seconds = parseDuration(read(item, 'duration'));
          const localInstant = toInstant(localStart);
          if (!id || !localStart || !localInstant || !seconds) continue;
          const offsetMs = (typeof offset === 'number' ? offset : 0) * 60_000;
          const startAt = new Date(Date.parse(localInstant) - offsetMs).toISOString();
          const label = `${String(read(item, 'detailed_sport_info') ?? '')} ${String(read(item, 'sport') ?? '')}`;
          collector.addActivity('polar', {
            sport: sportFromLabel(label),
            date: localStart.slice(0, 10),
            startAt,
            durationSeconds: Math.round(seconds),
            distanceMeters: number(read(item, 'distance')) || null,
            elevationGainMeters: null,
            activeKcal: number(read(item, 'calories')),
            averageHeartRate: number(read(item, 'heart_rate', 'average')) || null,
            maxHeartRate: number(read(item, 'heart_rate', 'maximum')) || null,
            vo2Max: null,
            heartRateHistogram: null,
          });
          addDetail({ id, key: instantKey(Date.parse(startAt)) });
        }
      },
    },
  ],
  async readDetail(client, { id }) {
    const bytes = await client.bytes(`/v3/exercises/${encodeURIComponent(id)}/fit`);
    return bytes && readActivityFile(bytes);
  },
};
