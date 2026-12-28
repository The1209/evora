import type { DayKey } from '@health/types';
import { addDays, diffDays } from './dates';
import { isPresent, mean, percentChange, type Point } from './stats';

export interface PeriodComparison {
  current: number | null;
  previous: number | null;
  difference: number | null;
  percent: number | null;
  /** Nombre de jours réellement mesurés sur la période. */
  coverage: number;
  length: number;
}

export function inRange<T extends { date: DayKey }>(
  items: readonly T[],
  from: DayKey,
  to: DayKey,
): T[] {
  return items.filter((item) => item.date >= from && item.date <= to);
}

/** Compare la moyenne d'une période à celle de même durée qui la précède. */
export function comparePeriods(
  points: readonly Point[],
  from: DayKey,
  to: DayKey,
): PeriodComparison {
  const length = diffDays(from, to) + 1;
  const values = inRange(points, from, to).map((point) => point.value);
  const before = inRange(points, addDays(from, -length), addDays(from, -1));
  const current = mean(values);
  const previous = mean(before.map((point) => point.value));
  return {
    current,
    previous,
    difference: isPresent(current) && isPresent(previous) ? current - previous : null,
    percent: percentChange(current, previous),
    coverage: values.filter(isPresent).length,
    length,
  };
}
