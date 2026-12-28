import { sumNutrients } from '@health/analytics';
import type {
  CareItem,
  DayKey,
  Goal,
  HealthDataset,
  MealEntry,
  MetricId,
  Nutrients,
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

/** Saisies de l'utilisateur, conservées séparément des données de démonstration. */
export interface UserEntries {
  meals: MealEntry[];
  water: { id: string; date: DayKey; ml: number }[];
  feelings: Record<DayKey, Feeling>;
  symptoms: Symptom[];
  care: CareItem[];
  goals: Goal[];
  /** Objectifs de démonstration masqués. */
  dismissedGoals: string[];
  notes: Record<string, string>;
  tapes: Tape[];
  views: SavedView[];
  readNotifications: string[];
}

export const EMPTY_ENTRIES: UserEntries = {
  meals: [],
  water: [],
  feelings: {},
  symptoms: [],
  care: [],
  goals: [],
  dismissedGoals: [],
  notes: {},
  tapes: [],
  views: [],
  readNotifications: [],
};

export interface Health extends HealthDataset {
  /** Total nutritionnel par jour. Un jour absent n'a pas été saisi. */
  intakeByDay: Map<DayKey, Nutrients>;
}

export const isUserEntry = (item: { id: string }) => item.id.startsWith('user-');

/** Assemble le jeu de données et les saisies, sans modifier ni l'un ni l'autre. */
export function mergeHealth(
  dataset: HealthDataset,
  entries: UserEntries,
  firstName: string | null,
): Health {
  const meals = [...dataset.meals, ...entries.meals];
  const byDay = new Map<DayKey, Nutrients[]>();
  for (const meal of meals) byDay.set(meal.date, [...(byDay.get(meal.date) ?? []), meal.nutrients]);
  const water = new Map<DayKey, number>();
  for (const drink of entries.water) water.set(drink.date, (water.get(drink.date) ?? 0) + drink.ml);
  return {
    ...dataset,
    profile: { ...dataset.profile, firstName: firstName ?? dataset.profile.firstName },
    meals,
    intakeByDay: new Map([...byDay].map(([date, items]) => [date, sumNutrients(items)])),
    days: dataset.days.map((day) => {
      const added = water.get(day.date);
      return added === undefined ? day : { ...day, hydrationMl: (day.hydrationMl ?? 0) + added };
    }),
    goals: [
      ...dataset.goals.filter((goal) => !entries.dismissedGoals.includes(goal.id)),
      ...entries.goals,
    ],
    symptoms: [...dataset.symptoms, ...entries.symptoms].sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
    care: [...dataset.care, ...entries.care].sort((a, b) => b.date.localeCompare(a.date)),
  };
}
