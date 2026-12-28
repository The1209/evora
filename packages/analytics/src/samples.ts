import { isPresent, mean, standardDeviation } from './stats';

export interface SampleComparison {
  current: number | null;
  previous: number | null;
  /** Nombre de valeurs réellement mesurées de chaque côté. */
  counts: { current: number; previous: number };
  /** `unknown` sous le minimum de mesures ; `stable` si l'écart ne dépasse pas les variations habituelles. */
  change: 'up' | 'down' | 'stable' | 'unknown';
}

/**
 * Compare deux séries de mesures. Un écart n'est retenu que s'il dépasse deux erreurs types :
 * en dessous, il est indiscernable des variations d'un jour à l'autre.
 */
export function compareSamples(
  current: readonly (number | null)[],
  previous: readonly (number | null)[],
  minSamples = 10,
): SampleComparison {
  const now = current.filter(isPresent);
  const before = previous.filter(isPresent);
  const result = {
    current: mean(now),
    previous: mean(before),
    counts: { current: now.length, previous: before.length },
  };
  if (now.length < Math.max(2, minSamples) || before.length < Math.max(2, minSamples)) {
    return { ...result, change: 'unknown' };
  }
  const difference = result.current! - result.previous!;
  const error = Math.sqrt(
    standardDeviation(now)! ** 2 / now.length + standardDeviation(before)! ** 2 / before.length,
  );
  if (difference === 0 || Math.abs(difference) <= 2 * error) return { ...result, change: 'stable' };
  return { ...result, change: difference > 0 ? 'up' : 'down' };
}
