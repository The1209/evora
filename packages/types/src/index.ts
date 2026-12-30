/**
 * Modèle de domaine. Conventions (ADR 0003) :
 * - `DayKey` : date calendaire locale `AAAA-MM-JJ` ; `Instant` : ISO 8601 en UTC.
 * - Unités canoniques : kg, m, s, kcal, g, ml, bpm, ms.
 * - `null` signifie « donnée absente », jamais zéro.
 */
export type DayKey = string;
export type Instant = string;

/** `file` : fichier dont l'appareil d'origine est inconnu. */
export type SourceId =
  | 'garmin'
  | 'renpho'
  | 'strava'
  | 'apple-health'
  | 'google-health'
  | 'whoop'
  | 'oura'
  | 'withings'
  | 'polar'
  | 'file'
  | 'manual';

/** Sources synchronisées par leur API officielle. */
export type SyncedSource = Extract<
  SourceId,
  'garmin' | 'google-health' | 'strava' | 'whoop' | 'oura' | 'withings' | 'polar' | 'renpho'
>;

export interface Profile {
  firstName: string;
  birthDate: DayKey;
  sex: 'male' | 'female';
  heightCm: number;
  maxHeartRate: number;
  timeZone: string;
}

/** Agrégat quotidien. `isPartial` : journée en cours, à exclure des moyennes. */
export interface DailySummary {
  date: DayKey;
  isPartial: boolean;
  steps: number | null;
  activeKcal: number | null;
  restingKcal: number | null;
  restingHeartRate: number | null;
  /** Variabilité cardiaque : RMSSD chez Garmin, SDNN chez Apple. Comparable à source constante. */
  hrvMs: number | null;
  /** Stress estimé par la montre, 0 à 100. */
  stress: number | null;
  bodyBatteryMax: number | null;
  bodyBatteryMin: number | null;
  /** Somme des charges des activités dédupliquées. */
  trainingLoad: number | null;
  hydrationMl: number | null;
  /** Verres standard de 10 g d'alcool pur. */
  alcoholUnits: number | null;
}

/** `asleep` : sommeil mesuré sans détail de phase. */
export type SleepStage = 'deep' | 'light' | 'rem' | 'asleep' | 'awake';

export interface SleepSegment {
  stage: SleepStage;
  startMinute: number;
  durationMinutes: number;
}

export interface SleepNight {
  /** Jour du réveil. */
  date: DayKey;
  startAt: Instant;
  endAt: Instant;
  source: SourceId;
  /** Score propriétaire fourni par la source. */
  sourceScore: number | null;
  minutes: Record<SleepStage, number>;
  awakenings: number | null;
  /** Déroulé de la nuit ; vide si la source ne fournit que des totaux. */
  segments: SleepSegment[];
  averageHeartRate: number | null;
  respirationRate: number | null;
  oxygenSaturation: number | null;
  napMinutes: number | null;
}

export type Sport =
  'run' | 'trail' | 'ride' | 'hike' | 'walk' | 'swim' | 'strength' | 'ski' | 'team' | 'other';

export interface Activity {
  id: string;
  externalId: string;
  source: SourceId;
  /** Autres sources ayant fourni la même séance, écartées par la déduplication. */
  duplicateSources: SourceId[];
  sport: Sport;
  title: string;
  date: DayKey;
  startAt: Instant;
  durationSeconds: number;
  distanceMeters: number | null;
  elevationGainMeters: number | null;
  activeKcal: number | null;
  averageHeartRate: number | null;
  maxHeartRate: number | null;
  /** Secondes passées dans les zones 1 à 5. */
  zoneSeconds: [number, number, number, number, number] | null;
  trainingLoad: number | null;
  vo2Max: number | null;
}

export interface ActivitySample {
  elapsedSeconds: number;
  distanceMeters: number;
  altitudeMeters: number | null;
  heartRate: number | null;
  speedMps: number | null;
  /** Position en mètres par rapport au départ, jamais des coordonnées absolues. */
  x: number;
  y: number;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
}

/** Total d'un jour lu dans une seule application ; elle n'écrit pas toujours tous les nutriments. */
export type Intake = Pick<Nutrients, 'kcal'> & {
  [K in Exclude<keyof Nutrients, 'kcal'>]: number | null;
};

export interface DailyNutrition extends Intake {
  date: DayKey;
  /** Application où les repas ont été notés. */
  app: string;
  source: SourceId;
}

/** Valeurs nutritionnelles pour 100 g. Une fiche de produit peut être incomplète. */
export interface Product {
  id: string;
  name: string;
  per100g: Intake;
  /** `null` : portion non indiquée. */
  portionGrams: number | null;
}

/** Aliment courant, entièrement renseigné. */
export interface Food extends Product {
  per100g: Nutrients;
  portionGrams: number;
}

export interface MealEntry {
  id: string;
  date: DayKey;
  slot: MealSlot;
  foodId: string;
  name: string;
  grams: number;
  nutrients: Intake;
  source: SourceId;
}

export interface BodyMeasurement {
  /** Présent pour une pesée saisie à la main, donc supprimable. */
  id?: string;
  date: DayKey;
  measuredAt: Instant;
  source: SourceId;
  weightKg: number;
  bodyFatPercent: number | null;
  muscleMassKg: number | null;
  waterPercent: number | null;
  boneMassKg: number | null;
  visceralFat: number | null;
}

export interface LabResult {
  id: string;
  marker: string;
  label: string;
  value: number;
  unit: string;
  referenceLow: number | null;
  referenceHigh: number | null;
  date: DayKey;
  laboratory: string;
}

export interface BloodPressure {
  id: string;
  date: DayKey;
  systolic: number;
  diastolic: number;
}

/** Source ayant fourni des mesures, déduite des imports. */
export interface SourceConnection {
  source: SourceId;
  /** Dernier import ou dernière synchronisation. */
  lastImportAt: Instant;
  /** Absent si les mesures viennent d'une synchronisation. */
  fileName: string | null;
}

export type MetricId =
  | 'weight'
  | 'bodyFat'
  | 'muscleMass'
  | 'sleepDuration'
  | 'sleepScore'
  | 'hrv'
  | 'restingHeartRate'
  | 'nightHeartRate'
  | 'stress'
  | 'recovery'
  | 'steps'
  | 'energySpent'
  | 'energyIntake'
  | 'protein'
  | 'hydration'
  | 'alcohol'
  | 'trainingLoad'
  | 'trainingMinutes'
  | 'distance';

/** `trend` : atteindre une valeur ; les autres : tenir un total ou une moyenne sur la période. */
export type GoalCadence = 'trend' | 'daily' | 'weekly' | 'monthly';

export interface Goal {
  id: string;
  metric: MetricId;
  cadence: GoalCadence;
  startValue: number | null;
  target: number;
  startDate: DayKey;
  deadline: DayKey | null;
}

export interface Symptom {
  id: string;
  type: string;
  /** 1 (léger) à 5 (très intense). */
  intensity: number;
  date: DayKey;
  durationHours: number | null;
  context: string;
  notes: string;
}

export interface CareItem {
  id: string;
  kind: 'treatment' | 'supplement' | 'appointment' | 'history';
  title: string;
  detail: string;
  date: DayKey;
}

/** Résumé quotidien fourni par une source. La charge et les saisies s'y ajoutent à l'assemblage. */
export type DailyRecord = Omit<
  DailySummary,
  'isPartial' | 'trainingLoad' | 'hydrationMl' | 'alcoholUnits'
>;

/**
 * Séance telle qu'importée. La répartition cardiaque `[bpm, secondes]` est conservée plutôt que les
 * zones : elles se recalculent si la fréquence maximale du profil change.
 */
export type ActivityRecord = Omit<
  Activity,
  'id' | 'source' | 'duplicateSources' | 'zoneSeconds' | 'trainingLoad'
> & { heartRateHistogram: [number, number][] | null };

export type HealthRecord =
  | { kind: 'daily'; key: string; data: DailyRecord }
  | { kind: 'night'; key: string; data: Omit<SleepNight, 'source'> }
  | { kind: 'activity'; key: string; data: ActivityRecord }
  | { kind: 'body'; key: string; data: Omit<BodyMeasurement, 'source' | 'id'> }
  | { kind: 'nutrition'; key: string; data: Omit<DailyNutrition, 'source'> }
  | { kind: 'samples'; key: string; data: ActivitySample[] };

/** Mesure enregistrée dans le compte, avec sa source. */
export type StoredRecord = HealthRecord & { source: SourceId };

export interface HealthDataset {
  today: DayKey;
  profile: Profile;
  days: DailySummary[];
  nights: SleepNight[];
  activities: Activity[];
  nutrition: DailyNutrition[];
  meals: MealEntry[];
  foods: Food[];
  body: BodyMeasurement[];
  labResults: LabResult[];
  bloodPressure: BloodPressure[];
  goals: Goal[];
  symptoms: Symptom[];
  care: CareItem[];
  connections: SourceConnection[];
  /** Sources ayant fourni chaque mesure quotidienne. */
  dailySources: Partial<Record<keyof DailyRecord, SourceId[]>>;
  /** Période où l'absence de séance signifie « repos », et non « inconnu ». */
  trainingCoverage: { from: DayKey; to: DayKey } | null;
}

/** Mois civil, `AAAA-MM`. */
export type MonthKey = string;

export type ExpenseCategory =
  | 'housing'
  | 'groceries'
  | 'transport'
  | 'subscriptions'
  | 'health'
  | 'restaurants'
  | 'leisure'
  | 'other';

/** Mouvement personnel saisi à la main. Montant en centimes, toujours positif : `kind` donne le sens. */
export interface BudgetMovement {
  id: string;
  date: DayKey;
  kind: 'income' | 'expense' | 'deposit' | 'withdrawal';
  label: string;
  amountCents: number;
  /** Seulement pour une dépense. */
  category: ExpenseCategory | null;
  /** Épargne concernée ; `null` : épargne sans projet, ou autre mouvement. */
  goalId: string | null;
}

/** Revenu ou dépense identique chaque mois. */
export interface RecurringMovement {
  id: string;
  kind: 'income' | 'expense';
  label: string;
  amountCents: number;
  category: ExpenseCategory | null;
  from: MonthKey;
  /** Dernier mois compris ; `null` : toujours en cours. */
  until: MonthKey | null;
}

export interface SavingsGoal {
  id: string;
  name: string;
  /** Somme prévue chaque mois. */
  monthlyCents: number;
  /** `null` : épargne sans montant visé. */
  targetCents: number | null;
  /** Déjà de côté à la création. */
  startCents: number;
  deadline: MonthKey | null;
}

export interface Budget {
  movements: BudgetMovement[];
  recurring: RecurringMovement[];
  savingsGoals: SavingsGoal[];
}
