import { z } from 'zod';

const day = z.iso.date();
const instant = z.iso.datetime();
const amount = z.number().min(0).max(1e7);
const optional = amount.nullable();
const key = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[\w.:-]+$/);

/** Une mesure `manual` vit dans les saisies, pas ici. */
export const sourceSchema = z.enum([
  'garmin',
  'renpho',
  'strava',
  'apple-health',
  'google-health',
  'whoop',
  'oura',
  'withings',
  'polar',
  'file',
]);

const daily = z.strictObject({
  date: day,
  steps: optional,
  activeKcal: optional,
  restingKcal: optional,
  restingHeartRate: optional,
  hrvMs: optional,
  stress: optional,
  bodyBatteryMax: optional,
  bodyBatteryMin: optional,
});

const stage = z.enum(['deep', 'light', 'rem', 'asleep', 'awake']);

const night = z.strictObject({
  date: day,
  startAt: instant,
  endAt: instant,
  sourceScore: optional,
  minutes: z.strictObject({
    deep: amount,
    light: amount,
    rem: amount,
    asleep: amount,
    awake: amount,
  }),
  awakenings: optional,
  segments: z
    .array(z.strictObject({ stage, startMinute: amount, durationMinutes: amount }))
    .max(500),
  averageHeartRate: optional,
  respirationRate: optional,
  oxygenSaturation: optional,
  napMinutes: optional,
});

const activity = z.strictObject({
  externalId: key,
  sport: z.enum([
    'run',
    'trail',
    'ride',
    'hike',
    'walk',
    'swim',
    'strength',
    'ski',
    'team',
    'other',
  ]),
  title: z.string().max(200),
  date: day,
  startAt: instant,
  durationSeconds: amount,
  distanceMeters: optional,
  elevationGainMeters: optional,
  activeKcal: optional,
  averageHeartRate: optional,
  maxHeartRate: optional,
  vo2Max: optional,
  heartRateHistogram: z
    .array(z.tuple([amount, amount]))
    .max(300)
    .nullable(),
});

const body = z.strictObject({
  date: day,
  measuredAt: instant,
  weightKg: z.number().min(1).max(500),
  bodyFatPercent: optional,
  muscleMassKg: optional,
  waterPercent: optional,
  boneMassKg: optional,
  visceralFat: optional,
});

const nutrition = z.strictObject({
  date: day,
  app: z.string().max(100),
  kcal: amount,
  protein: optional,
  carbs: optional,
  fat: optional,
  fiber: optional,
  sugar: optional,
});

const coordinate = z.number().min(-1e7).max(1e7);
const samples = z
  .array(
    z.strictObject({
      elapsedSeconds: amount,
      distanceMeters: amount,
      altitudeMeters: coordinate.nullable(),
      heartRate: optional,
      speedMps: optional,
      x: coordinate,
      y: coordinate,
    }),
  )
  .max(1000);

export const recordSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('daily'), key, data: daily }),
  z.object({ kind: z.literal('night'), key, data: night }),
  z.object({ kind: z.literal('activity'), key, data: activity }),
  z.object({ kind: z.literal('body'), key, data: body }),
  z.object({ kind: z.literal('nutrition'), key, data: nutrition }),
  z.object({ kind: z.literal('samples'), key, data: samples }),
]);

export const recordsSchema = z.object({
  source: sourceSchema,
  records: z.array(recordSchema).max(1000),
});

export const importSchema = z.object({ source: sourceSchema, fileName: z.string().max(255) });
export const deleteSourceSchema = z.object({ source: sourceSchema });
export const stateSchema = z.object({
  revision: z.number().int().min(0),
  data: z.record(z.string(), z.unknown()),
});

export type RecordsInput = z.infer<typeof recordsSchema>;
export type ImportInput = z.infer<typeof importSchema>;
export type DeleteSourceInput = z.infer<typeof deleteSourceSchema>;
export type StateInput = z.infer<typeof stateSchema>;
