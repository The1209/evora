import type { DayKey } from '@health/types';
import { addDays, diffDays, startOfWeek } from './dates';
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

export type Aggregation = 'day' | 'week' | 'month';

/** Regroupe une série par semaine ou par mois. Les groupes sans mesure valent `null`. */
export function aggregate(
  points: readonly Point[],
  by: Aggregation,
  method: 'mean' | 'sum' = 'mean',
): Point[] {
  if (by === 'day') return [...points];
  const groups = new Map<DayKey, (number | null)[]>();
  for (const { date, value } of points) {
    const key = by === 'week' ? startOfWeek(date) : `${date.slice(0, 7)}-01`;
    groups.set(key, [...(groups.get(key) ?? []), value]);
  }
  return [...groups].map(([date, values]) => {
    const average = mean(values);
    const count = values.filter(isPresent).length;
    return { date, value: average !== null && method === 'sum' ? average * count : average };
  });
}
