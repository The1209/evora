import type { MetricId, Profile } from '@health/types';

export const WIDGETS = {
  report: 'Bilan de la journée',
  activity: 'Activité physique',
  sleep: 'Sommeil',
  nutrition: 'Nutrition',
  hydration: 'Hydratation',
  body: 'Composition corporelle',
  evolution: 'Évolution du poids',
  load: 'Charge sportive et récupération',
  heart: 'Fréquence cardiaque',
  goals: 'Objectifs',
} as const;

export type WidgetId = keyof typeof WIDGETS;

export const NOTIFICATION_KINDS = {
  report: 'Bilans disponibles',
  activity: 'Nouvelles activités',
  goal: 'Objectifs atteints',
  trend: 'Mesures inhabituelles',
} as const;

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

export const DATA_CATEGORIES = {
  sleep: 'Sommeil et récupération',
  activity: 'Activité et sport',
  nutrition: 'Nutrition, hydratation et alcool',
  body: 'Composition corporelle',
  medical: 'Analyses médicales',
} as const;

export type DataCategory = keyof typeof DATA_CATEGORIES;

/** Données personnelles nécessaires aux calculs. */
export type ProfileSettings = Pick<Profile, 'birthDate' | 'sex' | 'heightCm' | 'maxHeartRate'>;

/** `null` si un champ manque ou n'a pas de sens : le profil est alors redemandé. */
export function parseProfile(value: unknown): ProfileSettings | null {
  if (typeof value !== 'object' || value === null) return null;
  const { birthDate, sex, heightCm, maxHeartRate } = value as Partial<ProfileSettings>;
  const isValid =
    typeof birthDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(birthDate) &&
    !Number.isNaN(Date.parse(birthDate)) &&
    (sex === 'male' || sex === 'female') &&
    typeof heightCm === 'number' &&
    typeof maxHeartRate === 'number';
  return isValid ? { birthDate, sex, heightCm, maxHeartRate } : null;
}

export interface Settings {
  /** `null` tant que l'utilisateur ne l'a pas renseigné. */
  profile: ProfileSettings | null;
  firstName: string | null;
  units: 'metric' | 'imperial';
  widgets: { id: WidgetId; isVisible: boolean; isWide: boolean }[];
  keyMetrics: MetricId[];
  isSidebarCollapsed: boolean;
  notifications: Record<NotificationKind, boolean>;
  analysis: Record<DataCategory, boolean>;
}

export const DEFAULT_SETTINGS: Settings = {
  profile: null,
  firstName: null,
  units: 'metric',
  widgets: (Object.keys(WIDGETS) as WidgetId[]).map((id) => ({
    id,
    isVisible: true,
    isWide: id === 'report' || id === 'load',
  })),
  keyMetrics: ['energySpent', 'energyIntake', 'sleepDuration', 'recovery', 'weight', 'bodyFat'],
  isSidebarCollapsed: false,
  notifications: { report: true, activity: true, goal: true, trend: true },
  analysis: { sleep: true, activity: true, nutrition: true, body: true, medical: true },
};
