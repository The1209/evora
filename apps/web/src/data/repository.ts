import { dayKeyInTimeZone } from '@health/analytics';
import {
  buildActivitySamples,
  buildDemoDataset,
  buildSleepSegments,
  DEMO_PROFILE,
  DEMO_SOURCE_PRIORITY,
} from '@health/demo-data';
import type {
  Activity,
  ActivitySample,
  DayKey,
  HealthDataset,
  SleepNight,
  SleepSegment,
} from '@health/types';

/**
 * Seul point d'accès de l'interface aux données. En v0.2.0, ces fonctions appelleront l'API ; les
 * pages n'auront pas à changer.
 */
let cached: HealthDataset | null = null;

export function currentDay(): DayKey {
  return dayKeyInTimeZone(new Date(), DEMO_PROFILE.timeZone);
}

export function getDataset(): HealthDataset {
  const today = currentDay();
  if (cached?.today !== today) cached = buildDemoDataset(today);
  return cached!;
}

export const getActivitySamples = (activity: Activity): ActivitySample[] =>
  buildActivitySamples(activity);
export const getSleepSegments = (night: SleepNight): SleepSegment[] => buildSleepSegments(night);
export const getSourcePriority = () => DEMO_SOURCE_PRIORITY;
