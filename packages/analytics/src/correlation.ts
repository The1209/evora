import type { DayKey } from '@health/types';
import { addDays } from './dates';
import { isPresent, mean, sum, type Point } from './stats';

/** En dessous, aucune conclusion n'est produite. */
export const MIN_PAIRS = 30;

export interface CorrelationResult {
  status: 'insufficient-data' | 'no-relation' | 'relation';
  pairs: number;
  /** Coefficient de Spearman, robuste aux valeurs aberrantes. */
  rho: number | null;
  interval: [number, number] | null;
  strength: 'weak' | 'moderate' | 'strong' | null;
  points: { date: DayKey; x: number; y: number }[];
}

/** Rangs moyens, les ex æquo partagent le même rang. */
function ranks(values: readonly number[]): number[] {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const result = new Array<number>(values.length);
  let start = 0;
  while (start < order.length) {
    let end = start;
    while (end + 1 < order.length && order[end + 1]!.value === order[start]!.value) end += 1;
    for (let i = start; i <= end; i += 1) result[order[i]!.index] = (start + end) / 2 + 1;
    start = end + 1;
  }
  return result;
}

export function pearson(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length !== ys.length || xs.length < 2) return null;
  const mx = mean(xs)!;
  const my = mean(ys)!;
  const sxy = sum(xs.map((x, i) => (x - mx) * (ys[i]! - my)));
  const sxx = sum(xs.map((x) => (x - mx) ** 2));
  const syy = sum(ys.map((y) => (y - my) ** 2));
  return sxx === 0 || syy === 0 ? null : sxy / Math.sqrt(sxx * syy);
}

/**
 * Associe deux séries quotidiennes et mesure leur relation monotone.
 *
 * `lagDays` décale la seconde série (1 = effet le lendemain). L'intervalle à 99 % (transformation de
 * Fisher) est volontairement exigeant : plusieurs relations sont testées et des jours successifs ne
 * sont pas indépendants. Une relation détectée reste une association, jamais une causalité.
 */
export function correlate(
  seriesX: readonly Point[],
  seriesY: readonly Point[],
  lagDays = 0,
): CorrelationResult {
  const byDate = new Map(seriesY.map((point) => [point.date, point.value]));
  const points: CorrelationResult['points'] = [];
  for (const { date, value: x } of seriesX) {
    const y = byDate.get(addDays(date, lagDays));
    if (isPresent(x) && isPresent(y)) points.push({ date, x, y });
  }
  const rho =
    points.length < MIN_PAIRS
      ? null
      : pearson(ranks(points.map((p) => p.x)), ranks(points.map((p) => p.y)));
  if (rho === null) {
    return {
      status: 'insufficient-data',
      pairs: points.length,
      rho: null,
      interval: null,
      strength: null,
      points,
    };
  }
  const z = Math.atanh(Math.max(-0.9999, Math.min(0.9999, rho)));
  const margin = 2.576 * Math.sqrt(1.06 / (points.length - 3));
  const interval: [number, number] = [Math.tanh(z - margin), Math.tanh(z + margin)];
  const isRelation = Math.abs(rho) >= 0.2 && interval[0] * interval[1] > 0;
  const magnitude = Math.abs(rho);
  return {
    status: isRelation ? 'relation' : 'no-relation',
    pairs: points.length,
    rho,
    interval,
    strength: !isRelation
      ? null
      : magnitude < 0.4
        ? 'weak'
        : magnitude < 0.6
          ? 'moderate'
          : 'strong',
    points,
  };
}
