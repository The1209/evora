import type { DayKey } from '@health/types';
import { addDays, diffDays } from './dates';

export interface Point {
  date: DayKey;
  value: number | null;
}

export function isPresent<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Moyenne des valeurs présentes, `null` s'il n'y en a aucune. */
export function mean(values: readonly (number | null)[]): number | null {
  const present = values.filter(isPresent);
  return present.length === 0 ? null : sum(present) / present.length;
}

export function median(values: readonly (number | null)[]): number | null {
  const sorted = values.filter(isPresent).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Écart type d'échantillon (n − 1). */
export function standardDeviation(values: readonly (number | null)[]): number | null {
  const present = values.filter(isPresent);
  if (present.length < 2) return null;
  const average = sum(present) / present.length;
  return Math.sqrt(sum(present.map((value) => (value - average) ** 2)) / (present.length - 1));
}

/**
 * Moyenne mobile sur une fenêtre calendaire finissant au jour considéré. Les jours sans mesure ne
 * comptent pas ; sous `minSamples` mesures, le résultat est `null` plutôt qu'une valeur trompeuse.
 */
export function movingAverage(
  points: readonly Point[],
  windowDays: number,
  minSamples = 2,
): Point[] {
  const byDate = new Map(points.map((point) => [point.date, point.value]));
  return points.map(({ date }) => {
    const window: number[] = [];
    for (let offset = 0; offset < windowDays; offset += 1) {
      const value = byDate.get(addDays(date, -offset));
      if (isPresent(value)) window.push(value);
    }
    return { date, value: window.length < minSamples ? null : mean(window) };
  });
}

export interface Trend {
  perWeek: number;
  /** Demi-largeur de l'intervalle à 95 % de la pente hebdomadaire. */
  marginPerWeek: number;
  samples: number;
  /** Faux si l'intervalle contient zéro : la variation est indiscernable du bruit. */
  isSignificant: boolean;
}

/** Régression linéaire simple en fonction du temps réel. Exige au moins sept mesures. */
export function linearTrend(points: readonly Point[]): Trend | null {
  const present = points.filter((point): point is Point & { value: number } =>
    isPresent(point.value),
  );
  const first = present[0];
  if (!first || present.length < 7) return null;
  const xs = present.map((point) => diffDays(first.date, point.date));
  const ys = present.map((point) => point.value);
  const meanX = mean(xs)!;
  const meanY = mean(ys)!;
  const sxx = sum(xs.map((x) => (x - meanX) ** 2));
  if (sxx === 0) return null;
  const slope = sum(xs.map((x, index) => (x - meanX) * (ys[index]! - meanY))) / sxx;
  const residual = sum(xs.map((x, index) => (ys[index]! - meanY - slope * (x - meanX)) ** 2));
  const margin = 1.96 * Math.sqrt(residual / (present.length - 2) / sxx);
  return {
    perWeek: slope * 7,
    marginPerWeek: margin * 7,
    samples: present.length,
    isSignificant: Math.abs(slope) > margin,
  };
}

/** Variation relative en pourcentage, `null` si la référence est absente ou nulle. */
export function percentChange(current: number | null, reference: number | null): number | null {
  if (!isPresent(current) || !isPresent(reference) || reference === 0) return null;
  return ((current - reference) / Math.abs(reference)) * 100;
}
