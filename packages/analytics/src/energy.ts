import type { Intake, Profile } from '@health/types';
import { isPresent } from './stats';

/** Métabolisme de base estimé, équation de Mifflin-St Jeor (kcal/jour). */
export function restingMetabolicRate(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: Profile['sex'],
): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export function bodyMassIndex(weightKg: number, heightCm: number): number {
  return weightKg / (heightCm / 100) ** 2;
}

/** Apport moins dépense. `null` si l'un des deux manque : un repas non saisi n'est pas un jeûne. */
export function energyBalance(intakeKcal: number | null, spentKcal: number | null): number | null {
  return isPresent(intakeKcal) && isPresent(spentKcal) ? intakeKcal - spentKcal : null;
}

const NUTRIENT_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar'] as const;

export function scaleNutrients<T extends Intake>(per100g: T, grams: number): T {
  if (!Number.isFinite(grams) || grams < 0) throw new RangeError('Quantité invalide');
  const result = { ...per100g };
  for (const key of NUTRIENT_KEYS) {
    const value = per100g[key];
    if (value !== null) Object.assign(result, { [key]: (value * grams) / 100 });
  }
  return result;
}

/** Un nutriment inconnu dans un seul aliment rend son total inconnu : une somme partielle tromperait. */
export function sumNutrients(items: readonly Intake[]): Intake {
  const result: Intake = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 };
  for (const item of items) {
    for (const key of NUTRIENT_KEYS) {
      const [total, value] = [result[key], item[key]];
      Object.assign(result, { [key]: total === null || value === null ? null : total + value });
    }
  }
  return result;
}

/** Fréquence cardiaque maximale estimée (Tanaka) : une moyenne de population, à ±10 bpm près. */
export const estimateMaxHeartRate = (age: number) => Math.round(208 - 0.7 * age);
