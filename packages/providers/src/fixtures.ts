import { zipSync } from 'fflate';
import { buildFit } from '../../imports/src/fixtures';
import type { Fetch } from './client';
import { decryptPayload, encryptPayload } from './renpho';

/**
 * Services simulés pour les tests, d'après les réponses décrites dans les documentations officielles
 * consultées en décembre 2026. Toutes les valeurs sont fictives ; aucun appel ne quitte la machine.
 */
export const TEST_KEY = 'cle-de-test-garmin';
export const TEST_CLIENT = { clientId: 'client-de-test', clientSecret: 'secret-de-test' };

export const TEST_ACCOUNT = { email: 'alex@example.test', password: 'mot de passe de test' };
/** Au-delà de la précision des nombres JavaScript, comme les vrais identifiants RENPHO. */
const RENPHO_ID = '5981614576857776001';
const RENPHO_TABLE = 'measurements_info_9';

const DAY = '2026-12-20';
const EARLIER = '2026-12-19';
const at = (time: string) => `${DAY}T${time}Z`;
const epoch = (instant: string) => Date.parse(instant) / 1000;
const civil = { date: { year: 2026, month: 12, day: 20 } };
const interval = (startTime: string, endTime: string) => ({
  startTime,
  endTime,
  startUtcOffset: '3600s',
  endUtcOffset: '3600s',
});

export interface Call {
  method: string;
  url: URL;
  body: string;
  headers: Headers;
}

const GARMIN: Record<string, (call: Call) => unknown> = {
  '/usersummary-service/v2/dailysummaries': () => ({
    data: [
      {
        calendarDate: DAY,
        movement: { steps: { value: 11_240, goal: 9000 } },
        calories: { burnedResting: 1820, burnedActive: 655, burnedTotal: 2475 },
        heartRate: { minValue: 44, restingValue: 47 },
        stress: { avgLevel: 24 },
        bodyBattery: { minValue: 18, maxValue: 91 },
      },
      { calendarDate: EARLIER, stress: { avgLevel: -1 } },
    ],
  }),
  '/sleep-service/sleep/dailySleepSummariesByDate': () => [
    {
      calendarDate: DAY,
      sleepTimeSeconds: 26_400,
      napTimeSeconds: 1200,
      sleepStartTimestampGMT: `${EARLIER}T22:10:00.0`,
      sleepEndTimestampGMT: `${DAY}T05:45:00.0`,
      deepSleepSeconds: 5400,
      lightSleepSeconds: 15_000,
      remSleepSeconds: 6000,
      awakeSleepSeconds: 900,
      averageSpO2Value: 95,
      averageRespirationValue: 13.2,
      avgHeartRate: 51,
      awakeCount: 2,
      sleepScores: { overall: { value: 84, qualifierKey: 'GOOD' } },
    },
    { calendarDate: EARLIER },
  ],
  [`/hrv-service/hrv/daily`]: () => ({
    hrvSummaries: [{ calendarDate: DAY, lastNightAvg: 68, weeklyAvg: 64, status: 'BALANCED' }],
  }),
  '/weight-service/weight/range': () => ({
    dailyWeightSummaries: [
      {
        summaryDate: DAY,
        allWeightMetrics: [
          {
            calendarDate: DAY,
            timestampGMT: `${DAY}T06:15:00.000+0000`,
            weight: 74_200,
            bodyFat: 16.4,
            bodyWater: 60.1,
            muscleMass: 35_100,
            boneMass: 3200,
          },
        ],
      },
    ],
  }),
  '/activitylist-service/activities/search/activities': () => [
    {
      activityId: 9_001,
      activityName: 'Sortie longue',
      activityType: { typeKey: 'trail_running' },
      startTimeGMT: `${DAY} 08:00:00`,
      startTimeLocal: `${DAY} 09:00:00`,
      duration: 1800.4,
      distance: 5040,
      elevationGain: 210,
      calories: 430,
      bmrCalories: 38,
      averageHR: 145,
      maxHR: 162,
      vO2MaxValue: 52,
    },
  ],
};

const GOOGLE: Record<string, unknown> = {
  'steps/dataPoints:dailyRollUp': {
    rollupDataPoints: [{ civilStartTime: civil, steps: { countSum: '8123' } }],
  },
  'active-energy-burned/dataPoints:dailyRollUp': {
    rollupDataPoints: [{ civilStartTime: civil, activeEnergyBurned: { kcalSum: 500 } }],
  },
  'total-calories/dataPoints:dailyRollUp': {
    rollupDataPoints: [{ civilStartTime: civil, totalCalories: { kcalSum: 2300 } }],
  },
  'daily-resting-heart-rate/dataPoints:reconcile': {
    dataPoints: [{ dailyRestingHeartRate: { date: civil.date, beatsPerMinute: '49' } }],
  },
  'daily-heart-rate-variability/dataPoints:reconcile': {
    dataPoints: [
      {
        dailyHeartRateVariability: {
          date: civil.date,
          averageHeartRateVariabilityMilliseconds: 55.5,
        },
      },
    ],
  },
  'weight/dataPoints:reconcile': {
    dataPoints: [
      {
        weight: {
          weightGrams: 74_300,
          sampleTime: { physicalTime: at('06:15:00'), utcOffset: '3600s' },
        },
      },
    ],
  },
  'body-fat/dataPoints:reconcile': {
    dataPoints: [
      {
        bodyFat: {
          percentage: 17.2,
          sampleTime: { physicalTime: at('06:15:20'), utcOffset: '3600s' },
        },
      },
    ],
  },
  'sleep/dataPoints:reconcile': {
    dataPoints: [
      {
        sleep: {
          interval: interval(`${EARLIER}T23:30:00Z`, at('05:30:00')),
          stages: [
            { type: 'LIGHT', startTime: `${EARLIER}T23:30:00Z`, endTime: at('02:30:00') },
            { type: 'DEEP', startTime: at('02:30:00'), endTime: at('04:00:00') },
            { type: 'REM', startTime: at('04:00:00'), endTime: at('05:20:00') },
            { type: 'AWAKE', startTime: at('05:20:00'), endTime: at('05:30:00') },
          ],
        },
      },
      {
        sleep: { interval: interval(at('13:00:00'), at('13:30:00')), metadata: { nap: true } },
      },
    ],
  },
  'nutrition-log/dataPoints:reconcile': {
    dataPoints: [
      {
        nutritionLog: {
          interval: interval(at('07:00:00'), at('07:10:00')),
          foodDisplayName: 'Flocons d’avoine',
          energy: { kcal: 370 },
          totalCarbohydrate: { grams: 59 },
          totalFat: { grams: 7 },
          nutrients: [
            { nutrient: 'PROTEIN', quantity: { grams: 13 } },
            { nutrient: 'DIETARY_FIBER', quantity: { grams: 10 } },
          ],
        },
      },
      {
        // 23 h 30 UTC la veille : déjà ce jour-là à Paris.
        nutritionLog: {
          interval: interval(`${EARLIER}T23:30:00Z`, `${EARLIER}T23:40:00Z`),
          foodDisplayName: 'Yaourt',
          energy: { kcal: 97 },
          totalCarbohydrate: { grams: 4 },
          totalFat: { grams: 5 },
          nutrients: [{ nutrient: 'PROTEIN', quantity: { grams: 9 } }],
        },
      },
    ],
  },
  'exercise/dataPoints:reconcile': {
    dataPoints: [
      {
        exercise: {
          interval: interval(at('17:00:00'), at('18:05:00')),
          exerciseType: 'STRENGTH_TRAINING',
          displayName: 'Musculation',
          activeDuration: '3600s',
          metricsSummary: { caloriesKcal: 320, averageHeartRateBeatsPerMinute: '118' },
        },
      },
    ],
  },
};

const STRAVA_ACTIVITY = {
  id: 7_001,
  id_str: '7001',
  name: 'Sortie du midi',
  sport_type: 'Ride',
  start_date: at('11:00:00'),
  start_date_local: at('12:00:00'),
  moving_time: 1800,
  elapsed_time: 1900,
  distance: 14_000,
  total_elevation_gain: 120,
  average_heartrate: 139.5,
  max_heartrate: 168,
};

const STREAM_TIMES = Array.from({ length: 180 }, (_, index) => index * 10);
const STRAVA_STREAMS = {
  time: { data: STREAM_TIMES },
  distance: { data: STREAM_TIMES.map((time) => time * 7.8) },
  altitude: { data: STREAM_TIMES.map((time) => 200 + time / 60) },
  heartrate: { data: STREAM_TIMES.map(() => 140) },
};

const WHOOP: Record<string, (call: Call) => unknown> = {
  '/developer/v2/activity/sleep': ({ url }) =>
    url.searchParams.has('nextToken')
      ? {
          records: [
            {
              id: 'sommeil-1',
              cycle_id: 11,
              start: `${EARLIER}T22:00:00.000Z`,
              end: at('05:30:00.000'),
              timezone_offset: '+01:00',
              nap: false,
              score_state: 'SCORED',
              score: {
                stage_summary: {
                  total_awake_time_milli: 1_200_000,
                  total_light_sleep_time_milli: 14_400_000,
                  total_slow_wave_sleep_time_milli: 5_400_000,
                  total_rem_sleep_time_milli: 6_000_000,
                  disturbance_count: 4,
                },
                respiratory_rate: 14.1,
                sleep_performance_percentage: 88,
              },
            },
          ],
        }
      : { records: [{ id: 'en-attente', score_state: 'PENDING_SCORE' }], next_token: 'suite' },
  '/developer/v2/recovery': () => ({
    records: [
      {
        cycle_id: 11,
        sleep_id: 'sommeil-1',
        score_state: 'SCORED',
        score: { resting_heart_rate: 46, hrv_rmssd_milli: 71.5, spo2_percentage: 96.1 },
      },
    ],
  }),
  '/developer/v2/cycle': () => ({
    records: [{ id: 11, score_state: 'SCORED', step_count: 9050, score: { kilojoule: 9000 } }],
  }),
  '/developer/v2/activity/workout': () => ({
    records: [
      {
        id: 'seance-1',
        start: at('17:00:00.000'),
        end: at('17:45:00.000'),
        timezone_offset: '+01:00',
        sport_name: 'running',
        score_state: 'SCORED',
        score: {
          average_heart_rate: 150,
          max_heart_rate: 172,
          kilojoule: 1673.6,
          distance_meter: 8000,
          altitude_gain_meter: 60,
        },
      },
    ],
  }),
};

const OURA: Record<string, unknown[]> = {
  daily_sleep: [{ day: DAY, score: 82 }],
  sleep: [
    {
      day: DAY,
      type: 'long_sleep',
      bedtime_start: `${EARLIER}T23:00:00+01:00`,
      bedtime_end: `${DAY}T00:00:00+01:00`,
      deep_sleep_duration: 1200,
      light_sleep_duration: 1500,
      rem_sleep_duration: 600,
      awake_time: 300,
      sleep_phase_5_min: '422111122333',
      average_heart_rate: 52.4,
      average_hrv: 63,
      average_breath: 13.9,
      lowest_heart_rate: 45,
    },
    { day: DAY, type: 'rest', bedtime_start: at('13:00:00'), bedtime_end: at('13:20:00') },
  ],
  daily_activity: [{ day: DAY, steps: 7600, active_calories: 420, total_calories: 2350 }],
  workout: [
    {
      day: DAY,
      activity: 'cycling',
      start_datetime: `${DAY}T18:00:00+01:00`,
      end_datetime: `${DAY}T18:40:00+01:00`,
      calories: 310,
      distance: 15_000,
      label: null,
    },
  ],
};

const WITHINGS: Record<string, unknown> = {
  getmeas: {
    timezone: 'Europe/Paris',
    measuregrps: [
      {
        date: epoch(at('06:20:00')),
        attrib: 0,
        measures: [
          { type: 1, value: 74_500, unit: -3 },
          { type: 6, value: 171, unit: -1 },
          { type: 76, value: 5850, unit: -2 },
          { type: 77, value: 4470, unit: -2 },
          { type: 88, value: 310, unit: -2 },
        ],
      },
      {
        date: epoch(at('06:30:00')),
        attrib: 1,
        measures: [{ type: 1, value: 60_000, unit: -3 }],
      },
    ],
  },
  getsummary: {
    more: false,
    series: [
      {
        date: DAY,
        startdate: epoch(`${EARLIER}T22:30:00Z`),
        enddate: epoch(at('06:00:00')),
        data: {
          deepsleepduration: 5400,
          lightsleepduration: 14_400,
          remsleepduration: 5400,
          wakeupduration: 1200,
          wakeupcount: 1,
          hr_average: 53,
          rr_average: 14,
          sleep_score: 79,
        },
      },
    ],
  },
  getactivity: {
    more: false,
    activities: [{ date: DAY, steps: 6400, calories: 380, totalcalories: 2210 }],
  },
  getworkouts: {
    more: false,
    series: [
      {
        category: 498,
        timezone: 'Europe/Paris',
        startdate: epoch(at('08:00:00')),
        enddate: epoch(at('09:00:00')),
        data: { calories: 610, distance: 9000, hr_average: 148, hr_max: 171 },
      },
    ],
  },
};

const POLAR: Record<string, unknown> = {
  '/v3/users/sleep': {
    nights: [
      {
        date: DAY,
        sleep_start_time: `${EARLIER}T23:39:07+01:00`,
        sleep_end_time: `${DAY}T07:19:37+01:00`,
        light_sleep: 14_400,
        deep_sleep: 5400,
        rem_sleep: 6000,
        unrecognized_sleep_stage: 0,
        total_interruption_duration: 900,
        sleep_score: 80,
      },
    ],
  },
  '/v3/users/nightly-recharge': {
    recharges: [
      { date: DAY, heart_rate_avg: 50, heart_rate_variability_avg: 58, breathing_rate_avg: 14.1 },
    ],
  },
  '/v3/users/activities': [
    { start_time: `${DAY}T00:00:00`, steps: 8823, calories: 2500, active_calories: 700 },
  ],
  '/v3/exercises': [
    {
      id: '2AC312F',
      start_time: `${DAY}T09:00:00`,
      start_time_utc_offset: 60,
      duration: 'PT30M',
      calories: 390,
      distance: 5040,
      heart_rate: { average: 145, maximum: 162 },
      sport: 'RUNNING',
      detailed_sport_info: 'TRAIL_RUNNING',
    },
  ],
};

const renphoRow = (id: number, extra: object = {}) => ({
  id,
  bUserId: RENPHO_ID,
  timeStamp: epoch(at('06:15:42')) - id * 86_400,
  weight: 75.4,
  bodyfat: 18.2,
  water: 59.1,
  muscle: 52.8,
  sinew: 58.6,
  bone: 3.1,
  fatFreeWeight: 61.7,
  visfat: 7,
  ...extra,
});
/** Deux pages, dont une pesée d'un proche et une aux unités incohérentes. */
const RENPHO_ROWS = [
  renphoRow(0),
  renphoRow(1, { bone: 4.1 }),
  renphoRow(2, { bUserId: '42' }),
  ...Array.from({ length: 50 }, (_, index) => renphoRow(index + 3)),
];

function readRenpho({ url, body, headers }: Call): unknown {
  if (headers.get('appVersion') !== '6.6.0') return { code: -114, message: 'Decryption failed' };
  const answer = (data: unknown) => ({
    code: 101,
    msg: 'success',
    data: encryptPayload(data).encryptData,
  });
  const { encryptData } = JSON.parse(body) as { encryptData: string };
  const request = decryptPayload(encryptData) as Record<string, never>;
  switch (url.pathname) {
    case '/renpho-aggregation/device/countV2':
      return answer({
        scale: [{ tableName: RENPHO_TABLE, count: 0, userIds: [RENPHO_ID, '42'] }],
        compositionScale: [{ tableName: RENPHO_TABLE, count: 53, userIds: RENPHO_ID }],
      });
    case '/RenphoHealth/scale/queryBodyCompositionMeasureData': {
      const start = (Number(request.pageNum) - 1) * 50;
      return answer(
        request.tableName === RENPHO_TABLE && String(request.userIds) === RENPHO_ID
          ? RENPHO_ROWS.slice(start, start + 50)
          : [],
      );
    }
    default:
      return undefined;
  }
}

/** Réponse à la demande de lecture, ou `undefined` si l'adresse n'existe pas chez le fournisseur. */
function readData(call: Call): unknown {
  const { host, pathname, searchParams } = call.url;
  const fit = () => buildFit({ startAt: at('08:00:00') });
  switch (host) {
    case 'personal.connectapi.garmin.com': {
      if (pathname === '/download-service/files/activity/9001') {
        return zipSync({ '9001_ACTIVITY.fit': fit() });
      }
      const path = pathname.replace(/(\/\d{4}-\d{2}-\d{2}){2}$/, '');
      return GARMIN[path]?.(call);
    }
    case 'health.googleapis.com':
      return GOOGLE[pathname.replace('/v4/users/me/dataTypes/', '')];
    case 'www.strava.com':
      if (pathname === '/api/v3/athlete/activities') {
        return searchParams.get('page') === '1' ? [STRAVA_ACTIVITY] : [];
      }
      return pathname === '/api/v3/activities/7001/streams' ? STRAVA_STREAMS : undefined;
    case 'api.prod.whoop.com':
      return WHOOP[pathname]?.(call);
    case 'api.ouraring.com': {
      const data = OURA[pathname.replace('/v2/usercollection/', '')];
      return data && { data, next_token: null };
    }
    case 'wbsapi.withings.net': {
      const body = WITHINGS[new URLSearchParams(call.body).get('action') ?? ''];
      return body && { status: 0, body };
    }
    case 'www.polaraccesslink.com':
      return pathname === '/v3/exercises/2AC312F/fit' ? fit() : POLAR[pathname];
    case 'cloud.renpho.com':
      return readRenpho(call);
    default:
      return undefined;
  }
}

/** Fiches fictives, à la forme de celles d'Open Food Facts. */
const FOOD_PRODUCT = {
  code: '3000000000017',
  product_name: 'Skyr nature',
  brands: 'Marque de test, Autre',
  serving_quantity: 150,
  nutriments: {
    'energy-kcal_100g': 57,
    proteins_100g: 9.5,
    carbohydrates_100g: 3.6,
    fat_100g: 0.5,
    sugars_100g: 3.6,
  },
};

function readFoods({ pathname }: URL): unknown {
  if (pathname === '/search') {
    return {
      hits: [
        { ...FOOD_PRODUCT, brands: ['xx:Marque de test'] },
        { code: '3000000000024', product_name: 'Sans valeurs', nutriments: {} },
        {
          code: '3000000000031',
          product_name: 'Énergie impossible',
          nutriments: { 'energy-kcal_100g': 9000 },
        },
      ],
    };
  }
  return pathname.endsWith(`/${FOOD_PRODUCT.code}`)
    ? { status: 1, product: FOOD_PRODUCT }
    : { status: 0 };
}

const TOKEN_URLS = [
  'https://oauth2.googleapis.com/token',
  'https://www.strava.com/api/v3/oauth/token',
  'https://api.prod.whoop.com/oauth/oauth2/token',
  'https://api.ouraring.com/oauth/token',
  'https://wbsapi.withings.net/v2/oauth2',
  'https://polarremote.com/v2/oauth2/token',
];
const reply = (body: unknown, status = 200, headers?: HeadersInit) =>
  body instanceof Uint8Array
    ? new Response(new Uint8Array(body), { status, headers })
    : typeof body === 'string'
      ? new Response(body, { status, headers })
      : Response.json(body, { status, headers });

/**
 * `intercept` permet à un test de remplacer une réponse. Les jetons sont numérotés : seul le dernier
 * délivré est accepté, comme chez les fournisseurs qui les renouvellent.
 */
export function simulateProviders(
  intercept?: (call: Call) => Response | undefined,
  /** Vrai quand plusieurs comptes de test partagent ces services : tout jeton délivré reste valable. */
  isShared = false,
) {
  const calls: Call[] = [];
  let issued = 0;
  const isCurrent = (value: string | null | undefined, prefix: string) => {
    const number = Number(value?.startsWith(prefix) ? value.slice(prefix.length) : NaN);
    return isShared ? number >= 1 && number <= issued : number === issued;
  };

  const issueToken = (call: Call) => {
    const form = new URLSearchParams(call.body);
    const isKnown =
      form.get('client_secret') === TEST_CLIENT.clientSecret ||
      call.headers.get('authorization') ===
        `Basic ${btoa(`${TEST_CLIENT.clientId}:${TEST_CLIENT.clientSecret}`)}`;
    const isGranted =
      form.get('code') === 'code-de-test' ||
      isCurrent(form.get('refresh_token'), 'renouvellement-');
    if (!isKnown || !isGranted) return reply({ error: 'invalid_grant' }, 400);
    issued += 1;
    const tokens = {
      access_token: `jeton-${issued}`,
      refresh_token: `renouvellement-${issued}`,
      expires_in: 3600,
      ...(call.url.host === 'polarremote.com' && { x_user_id: 10_579 }),
    };
    return reply(call.url.host === 'wbsapi.withings.net' ? { status: 0, body: tokens } : tokens);
  };

  const fetch: Fetch = (input, init) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      url: new URL(String(input)),
      body: typeof init?.body === 'string' ? init.body : '',
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    const respond = () => {
      const replaced = intercept?.(call);
      if (replaced) return replaced;
      const address = call.url.origin + call.url.pathname;
      if (call.url.host.endsWith('.openfoodfacts.org')) return reply(readFoods(call.url));
      if (TOKEN_URLS.includes(address)) return issueToken(call);
      if (call.url.pathname.endsWith('/personal-api-key/token')) {
        if (call.headers.get('authorization') !== `ApiKey ${TEST_KEY}`) return reply('', 401);
        issued += 1;
        return reply(`jeton-${issued}`);
      }
      if (address === 'https://cloud.renpho.com/renpho-aggregation/user/login') {
        const { encryptData } = JSON.parse(call.body) as { encryptData: string };
        const { login } = decryptPayload(encryptData) as { login: typeof TEST_ACCOUNT };
        if (login.email !== TEST_ACCOUNT.email || login.password !== TEST_ACCOUNT.password) {
          return reply({ code: 104, msg: 'refused' });
        }
        issued += 1;
        const data = { login: { id: RENPHO_ID, token: `jeton-${issued}` } };
        return reply({ code: 101, data: encryptPayload(data).encryptData });
      }
      if (call.url.host === 'cloud.renpho.com') {
        // Session unique : la précédente est refusée dans une réponse 200.
        const isOpen =
          isCurrent(call.headers.get('token'), 'jeton-') &&
          call.headers.get('userId') === RENPHO_ID;
        return reply(isOpen ? readData(call) : { code: 403, msg: 'session replaced' });
      }
      if (address.endsWith('/revoke')) return reply({});
      if (!isCurrent(call.headers.get('authorization'), 'Bearer jeton-')) return reply('', 401);
      if (call.method === 'DELETE') return new Response(null, { status: 204 });
      if (address === 'https://www.polaraccesslink.com/v3/users') return reply({}, 409);
      const body = readData(call);
      return body === undefined ? reply('', 404) : reply(body);
    };
    return Promise.resolve(respond());
  };
  return { fetch, calls };
}
