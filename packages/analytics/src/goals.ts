import type { DayKey } from '@health/types';
import { addDays, diffDays } from './dates';
import type { Trend } from './stats';

/** Progression de 0 à 100 entre valeur initiale et cible, dans les deux sens. */
export function goalProgress(start: number, current: number, target: number): number {
  if (start === target) return current === target ? 100 : 0;
  const ratio = (current - start) / (target - start);
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100);
}

export type Projection =
  | { status: 'reached' }
  | { status: 'uncertain' }
  | { status: 'projected'; earliest: DayKey; latest: DayKey | null };

/**
 * Fourchette de dates d'atteinte si la tendance se maintient. Aucune date n'est donnée si la tendance
 * est indiscernable du bruit, va dans l'autre sens, ou mène à plus d'un an.
 */
export function projectGoal(
  start: number,
  current: number,
  target: number,
  trend: Trend | null,
  today: DayKey,
): Projection {
  const remaining = target - current;
  if (remaining === 0 || (target > start ? current >= target : current <= target)) {
    return { status: 'reached' };
  }
  if (!trend?.isSignificant || Math.sign(trend.perWeek) !== Math.sign(remaining)) {
    return { status: 'uncertain' };
  }
  const speed = Math.abs(trend.perWeek);
  const daysAt = (rate: number) => Math.ceil((Math.abs(remaining) / rate) * 7);
  const earliest = daysAt(speed + trend.marginPerWeek);
  if (earliest > 365) return { status: 'uncertain' };
  const latest = daysAt(speed - trend.marginPerWeek);
  return {
    status: 'projected',
    earliest: addDays(today, earliest),
    latest: latest > 730 ? null : addDays(today, latest),
  };
}

/** Rythme de poids prudent : au plus 1 % du poids par semaine, et un IMC cible d'au moins 18,5. */
export function weightGoalWarning(input: {
  currentKg: number;
  targetKg: number;
  heightCm: number;
  today: DayKey;
  deadline: DayKey | null;
}): 'target-too-low' | 'pace-too-fast' | null {
  if (input.targetKg / (input.heightCm / 100) ** 2 < 18.5) return 'target-too-low';
  if (!input.deadline) return null;
  const weeks = Math.max(1, diffDays(input.today, input.deadline)) / 7;
  const pace = Math.abs(input.targetKg - input.currentKg) / weeks;
  return pace > input.currentKg * 0.01 ? 'pace-too-fast' : null;
}
