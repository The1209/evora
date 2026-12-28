import {
  APPROACHES,
  BRIEFING_MIN,
  MOMENTS,
  SPORT_GOALS,
  SPORT_LEVELS,
  SPORTS,
  type Approach,
  type Choice,
  type CoachSport,
  type Moment,
  type SportGoal,
  type SportLevel,
} from '@health/evolution';
import { z } from 'zod';

const keysOf = <T extends string>(record: Record<T, unknown>) =>
  z.enum(Object.keys(record) as [T, ...T[]]);
const day = z.iso.date();
const amount = z.number().min(0).max(1e5).nullable();
const rating = z.number().int().min(1).max(5).nullable();

export const situationSchema = z.strictObject({
  today: day,
  profile: z.strictObject({
    sports: z
      .array(
        z.strictObject({
          sport: keysOf<CoachSport>(SPORTS),
          perWeek: z.number().int().min(1).max(14),
        }),
      )
      .min(1)
      .max(6),
    level: keysOf<SportLevel>(SPORT_LEVELS),
    goal: keysOf<SportGoal>(SPORT_GOALS),
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    notes: z.string().max(500),
  }),
  recovery: amount,
  loadRatio: amount,
  sleepMinutes: amount,
  usualSleepMinutes: amount,
  hrvMs: amount,
  usualHrvMs: amount,
  restingHeartRate: amount,
  usualRestingHeartRate: amount,
  fatigue: rating,
  soreness: rating,
  energy: rating,
  stress: rating,
  sessions: z
    .array(
      z.strictObject({
        date: day,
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
        minutes: z.number().min(0).max(3000),
        load: amount,
      }),
    )
    .max(120),
});

const choice = z.custom<Choice>(
  (value) => typeof value === 'string' && /^(rest|[a-z]+:(easy|moderate|hard))$/.test(value),
);

export const readSchema = z.object({ situation: situationSchema });
export const planSchema = readSchema.extend({ summary: z.string().max(2000) });
export const explainSchema = planSchema.extend({ choices: z.array(choice).min(1).max(7) });
export const reflectSchema = z.object({
  entryId: z.uuid(),
  approach: keysOf<Approach>(APPROACHES),
  message: z.string().trim().max(4000),
});

/** Des constats déjà rédigés, sans chiffre : le modèle les relie, il ne les calcule pas. */
export const briefingSchema = z.strictObject({
  moment: keysOf<Moment>(MOMENTS),
  facts: z.array(z.string().min(3).max(300)).min(BRIEFING_MIN).max(15),
});

export const rememberSchema = z.strictObject({ entryId: z.uuid() });

export type BriefingRequest = z.infer<typeof briefingSchema>;
export type ReadInput = z.infer<typeof readSchema>;
export type PlanInput = z.infer<typeof planSchema>;
export type ExplainInput = z.infer<typeof explainSchema>;
export type ReflectInput = z.infer<typeof reflectSchema>;
