import type { MetricId } from '@health/types';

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
  sync: 'Erreurs et autorisations de synchronisation',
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

export interface Settings {
  firstName: string | null;
  units: 'metric' | 'imperial';
  widgets: { id: WidgetId; isVisible: boolean; isWide: boolean }[];
  keyMetrics: MetricId[];
  isSidebarCollapsed: boolean;
  notifications: Record<NotificationKind, boolean>;
  analysis: Record<DataCategory, boolean>;
}

export const DEFAULT_SETTINGS: Settings = {
  firstName: null,
  units: 'metric',
  widgets: (Object.keys(WIDGETS) as WidgetId[]).map((id) => ({
    id,
    isVisible: true,
    isWide: id === 'report' || id === 'load',
  })),
  keyMetrics: ['energySpent', 'energyIntake', 'sleepDuration', 'recovery', 'weight', 'bodyFat'],
  isSidebarCollapsed: false,
  notifications: { report: true, activity: true, sync: true, goal: true, trend: true },
  analysis: { sleep: true, activity: true, nutrition: true, body: true, medical: true },
};
