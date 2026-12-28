import { summarizeTrack } from '@health/analytics';
import { instantKey, list, number, read, sportFromLabel, text, toInstant } from '@health/imports';
import { send } from './client';
import { basicAuth } from './oauth';
import type { Provider } from './provider';
import { dayAfter } from './records';

const PAGE_SIZE = 200;
const signed = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const epoch = (day: string) => Date.parse(`${day}T00:00:00Z`) / 1000;

/** API Strava v3. Un abonnement Strava est exigé pour créer une application, même personnelle. */
export const strava: Provider = {
  id: 'strava',
  // À remplacer par https://api-v3.strava.com, annoncée pour janvier 2027.
  baseUrl: 'https://www.strava.com/api/v3',
  historyDays: 365,
  pacingMs: 300,
  auth: {
    kind: 'oauth',
    authorizeUrl: 'https://www.strava.com/oauth/authorize',
    tokenUrl: 'https://www.strava.com/api/v3/oauth/token',
    scope: 'read,activity:read_all',
    authorizeParams: { approval_prompt: 'auto' },
    clientAuth: 'body',
  },
  async revoke(fetch, credentials, { accessToken }) {
    if (!('clientId' in credentials)) return;
    await send(
      fetch,
      'https://www.strava.com/oauth/revoke',
      { form: { token: accessToken } },
      basicAuth(credentials),
    );
  },
  steps: [
    {
      id: 'activities',
      label: 'Séances',
      windowDays: 365,
      async run({ client, from, to, collector, addDetail }) {
        for (let page = 1; ; page += 1) {
          const activities = list(
            await client.json('/athlete/activities', {
              // Les bornes sont en UTC : un jour de marge couvre tous les fuseaux.
              query: {
                after: epoch(from) - 86_400,
                before: epoch(dayAfter(to)) + 86_400,
                page,
                per_page: PAGE_SIZE,
              },
            }),
          );
          for (const item of activities) {
            const id = number(read(item, 'id'));
            const startAt = toInstant(read(item, 'start_date'));
            const seconds = number(read(item, 'moving_time')) || number(read(item, 'elapsed_time'));
            if (!id || !startAt || !seconds) continue;
            collector.addActivity('strava', {
              sport: sportFromLabel(String(read(item, 'sport_type') ?? read(item, 'type') ?? '')),
              title: text(read(item, 'name')) ?? undefined,
              date: (text(read(item, 'start_date_local')) ?? startAt).slice(0, 10),
              startAt,
              durationSeconds: seconds,
              distanceMeters: number(read(item, 'distance')) || null,
              elevationGainMeters: number(read(item, 'total_elevation_gain')),
              // La liste ne donne que le travail mécanique, qui n'est pas l'énergie dépensée.
              activeKcal: null,
              averageHeartRate: number(read(item, 'average_heartrate')),
              maxHeartRate: number(read(item, 'max_heartrate')),
              vo2Max: null,
              heartRateHistogram: null,
            });
            if (read(item, 'manual') !== true) {
              addDetail({
                id: text(read(item, 'id_str')) ?? String(id),
                key: instantKey(Date.parse(startAt)),
              });
            }
          }
          if (activities.length < PAGE_SIZE) return;
        }
      },
    },
  ],
  async readDetail(client, { id }) {
    const streams = await client.json(`/activities/${id}/streams`, {
      query: { keys: 'time,distance,latlng,altitude,heartrate', key_by_type: 'true' },
    });
    const stream = (name: string) => list(read(streams, name, 'data'));
    const [distance, position, altitude, heartRate] = [
      stream('distance'),
      stream('latlng'),
      stream('altitude'),
      stream('heartrate'),
    ];
    return summarizeTrack(
      stream('time').flatMap((time, index) => {
        const elapsed = number(time);
        if (elapsed === null) return [];
        const [latitude, longitude] = list(position[index]);
        return {
          time: elapsed * 1000,
          latitude: signed(latitude),
          longitude: signed(longitude),
          altitudeMeters: signed(altitude[index]),
          heartRate: number(heartRate[index]) || null,
          distanceMeters: number(distance[index]),
        };
      }),
    );
  },
};
