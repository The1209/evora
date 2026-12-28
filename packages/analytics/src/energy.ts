import type { Nutrients, Profile } from '@health/types';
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

export const EMPTY_NUTRIENTS: Nutrients = {
  kcal: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
};

const NUTRIENT_KEYS = Object.keys(EMPTY_NUTRIENTS) as (keyof Nutrients)[];

export function scaleNutrients(per100g: Nutrients, grams: number): Nutrients {
  if (!Number.isFinite(grams) || grams < 0) throw new RangeError('Quantité invalide');
  const result = { ...EMPTY_NUTRIENTS };
  for (const key of NUTRIENT_KEYS) result[key] = (per100g[key] * grams) / 100;
  return result;
}

export function sumNutrients(items: readonly Nutrients[]): Nutrients {
  const result = { ...EMPTY_NUTRIENTS };
  for (const item of items) for (const key of NUTRIENT_KEYS) result[key] += item[key];
  return result;
}

/** Fréquence cardiaque maximale estimée (Tanaka) : une moyenne de population, à ±10 bpm près. */
export const estimateMaxHeartRate = (age: number) => Math.round(208 - 0.7 * age);
