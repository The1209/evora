import { sumNutrients } from '@health/analytics';
import type { Briefing, CoachAdvice } from '@health/evolution';
import { FOODS } from './foods';
import type {
  BloodPressure,
  BodyMeasurement,
  Budget,
  CareItem,
  DayKey,
  Goal,
  HealthDataset,
  Intake,
  LabResult,
  MealEntry,
  MetricId,
  Symptom,
} from '@health/types';

export interface Feeling {
  energy: number | null;
  fatigue: number | null;
  motivation: number | null;
  soreness: number | null;
  stress: number | null;
  mood: number | null;
}

export interface Tape {
  id: string;
  date: DayKey;
  waistCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
}

export interface SavedView {
  id: string;
  name: string;
  metrics: MetricId[];
}

/** Saisies de l'utilisateur, conservées séparément des mesures importées. */
export interface UserEntries {
  meals: MealEntry[];
  water: { id: string; date: DayKey; ml: number }[];
  /** Verres standard de 10 g d'alcool pur. */
  drinks: { id: string; date: DayKey; units: number }[];
  weighings: (BodyMeasurement & { id: string })[];
  bloodPressure: BloodPressure[];
  labResults: LabResult[];
  feelings: Record<DayKey, Feeling>;
  symptoms: Symptom[];
  care: CareItem[];
  goals: Goal[];
  notes: Record<string, string>;
  tapes: Tape[];
  views: SavedView[];
  readNotifications: string[];
  /** Dernier programme proposé par l'assistant. */
  coachAdvice: CoachAdvice[];
  /** Dernier récapitulatif rédigé, pour ne pas le redemander à chaque visite. */
  briefings: Briefing[];
  /** Argent personnel. Jamais transmis à l'assistant. */
  budgetMovements: Budget['movements'];
  budgetRecurring: Budget['recurring'];
  savingsGoals: Budget['savingsGoals'];
}

export const EMPTY_ENTRIES: UserEntries = {
  meals: [],
  water: [],
  drinks: [],
  weighings: [],
  bloodPressure: [],
  labResults: [],
  feelings: {},
  symptoms: [],
  care: [],
  goals: [],
  notes: {},
  tapes: [],
  views: [],
  readNotifications: [],
  coachAdvice: [],
  briefings: [],
  budgetMovements: [],
  budgetRecurring: [],
  savingsGoals: [],
};

export const budgetOf = (entries: UserEntries): Budget => ({
  movements: entries.budgetMovements,
  recurring: entries.budgetRecurring,
  savingsGoals: entries.savingsGoals,
});

export interface Health extends HealthDataset {
  /**
   * Total nutritionnel par jour : celui de l'application importée, sinon la somme des repas saisis ici.
   * Les deux ne s'additionnent jamais. Un jour absent n'a pas été noté.
   */
  intakeByDay: Map<DayKey, Intake>;
}

const byDate = (a: { date: DayKey }, b: { date: DayKey }) => a.date.localeCompare(b.date);

const addUp = (current: number | null, added: number | undefined) =>
  added === undefined ? current : (current ?? 0) + added;

/** Assemble les mesures importées et les saisies, sans modifier ni l'un ni l'autre. */
export function mergeHealth(
  dataset: HealthDataset,
  entries: UserEntries,
  firstName: string | null,
): Health {
  const meals = [...dataset.meals, ...entries.meals];
  const byDay = new Map<DayKey, Intake[]>();
  for (const meal of meals) byDay.set(meal.date, [...(byDay.get(meal.date) ?? []), meal.nutrients]);
  const water = new Map<DayKey, number>();
  for (const drink of entries.water) water.set(drink.date, (water.get(drink.date) ?? 0) + drink.ml);
  const drinks = new Map<DayKey, number>();
  for (const { date, units } of entries.drinks) drinks.set(date, (drinks.get(date) ?? 0) + units);
  return {
    ...dataset,
    foods: FOODS,
    profile: { ...dataset.profile, firstName: firstName ?? dataset.profile.firstName },
    meals,
    intakeByDay: new Map<DayKey, Intake>([
      ...[...byDay].map(([date, items]) => [date, sumNutrients(items)] as const),
      ...dataset.nutrition.map((item) => [item.date, item] as const),
    ]),
    days: dataset.days.map((day) => ({
      ...day,
      hydrationMl: addUp(day.hydrationMl, water.get(day.date)),
      alcoholUnits: addUp(day.alcoholUnits, drinks.get(day.date)),
    })),
    body: [...dataset.body, ...entries.weighings].sort((a, b) =>
      a.measuredAt.localeCompare(b.measuredAt),
    ),
    bloodPressure: [...dataset.bloodPressure, ...entries.bloodPressure].sort(byDate),
    labResults: [...dataset.labResults, ...entries.labResults].sort(byDate),
    goals: [...dataset.goals, ...entries.goals],
    symptoms: [...dataset.symptoms, ...entries.symptoms].sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
    care: [...dataset.care, ...entries.care].sort((a, b) => b.date.localeCompare(a.date)),
  };
}
