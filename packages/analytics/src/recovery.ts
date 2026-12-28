import type { DailySummary, DayKey, SleepNight } from '@health/types';
import { addDays } from './dates';
import { isPresent, mean, standardDeviation, sum } from './stats';

export const RECOVERY_METHOD_VERSION = 'recovery-1';
/** Historique consulté avant le jour estimé. */
export const RECOVERY_WINDOW_DAYS = 42;
const MIN_BASELINE = 14;

export interface RecoveryFactor {
  key: 'hrv' | 'restingHeartRate' | 'sleep' | 'load';
  /** 0 à 100, 50 correspondant à l'habitude personnelle. */
  score: number;
  value: number;
  baseline: number;
}

export interface RecoveryEstimate {
  score: number;
  level: 'low' | 'moderate' | 'high';
  factors: RecoveryFactor[];
}

const WEIGHTS: Record<RecoveryFactor['key'], number> = {
  hrv: 0.4,
  restingHeartRate: 0.25,
  sleep: 0.25,
  load: 0.1,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function sleepMinutes(night: SleepNight): number {
  return night.minutes.deep + night.minutes.light + night.minutes.rem + night.minutes.asleep;
}

/** Rapport entre la charge moyenne sur 7 jours et sur 28 jours. */
export function loadRatio(days: readonly DailySummary[], date: DayKey): number | null {
  const byDate = new Map(days.map((day) => [day.date, day.trainingLoad]));
  const window = (length: number) =>
    Array.from({ length }, (_, i) => byDate.get(addDays(date, -1 - i))).filter(isPresent);
  const [acute, chronic] = [window(7), window(28)];
  if (acute.length < 7 || chronic.length < 21) return null;
  const chronicMean = mean(chronic)!;
  return chronicMean === 0 ? null : mean(acute)! / chronicMean;
}

/**
 * Estimation maison de la récupération, documentée dans docs/architecture/calculations.md.
 *
 * Compare les mesures du jour aux 42 jours précédents. Il faut la VFC ou la fréquence cardiaque au
 * repos, et 14 jours d'historique par facteur ; les poids des facteurs absents sont redistribués.
 * Ce n'est pas une mesure médicale validée.
 */
export function estimateRecovery(
  days: readonly DailySummary[],
  nights: readonly SleepNight[],
  date: DayKey,
): RecoveryEstimate | null {
  const today = days.find((day) => day.date === date);
  const night = nights.find((item) => item.date === date);
  const from = addDays(date, -RECOVERY_WINDOW_DAYS);
  const inBaseline = (item: { date: DayKey }) => item.date >= from && item.date < date;
  const history = days.filter(inBaseline);
  const factors: RecoveryFactor[] = [];

  const compare = (
    key: RecoveryFactor['key'],
    value: number | null | undefined,
    past: (number | null)[],
    direction: 1 | -1,
  ) => {
    const samples = past.filter(isPresent);
    const deviation = standardDeviation(samples);
    if (!isPresent(value) || samples.length < MIN_BASELINE || !deviation) return;
    const baseline = mean(samples)!;
    const z = ((value - baseline) / deviation) * direction;
    factors.push({ key, value, baseline, score: clamp(50 + z * 20, 0, 100) });
  };

  compare(
    'hrv',
    today?.hrvMs,
    history.map((day) => day.hrvMs),
    1,
  );
  compare(
    'restingHeartRate',
    today?.restingHeartRate,
    history.map((day) => day.restingHeartRate),
    -1,
  );
  if (factors.length === 0) return null;
  compare('sleep', night && sleepMinutes(night), nights.filter(inBaseline).map(sleepMinutes), 1);
  const ratio = loadRatio(days, date);
  if (ratio !== null) {
    factors.push({
      key: 'load',
      value: ratio,
      baseline: 1,
      score: clamp(50 - (ratio - 1) * 80, 0, 100),
    });
  }

  const totalWeight = sum(factors.map((factor) => WEIGHTS[factor.key]));
  const score = Math.round(
    sum(factors.map((factor) => factor.score * WEIGHTS[factor.key])) / totalWeight,
  );
  return { score, level: score < 40 ? 'low' : score < 62 ? 'moderate' : 'high', factors };
}

/** Écart type de l'heure de coucher en minutes, sur un cadran centré à minuit. */
export function bedtimeVariability(bedtimesInMinutes: readonly number[]): number | null {
  if (bedtimesInMinutes.length < 5) return null;
  return standardDeviation(
    bedtimesInMinutes.map((minute) => (minute > 720 ? minute - 1440 : minute)),
  );
}
