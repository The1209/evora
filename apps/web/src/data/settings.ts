import type { SportProfile } from '@health/evolution';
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
  saving: 'Épargne du mois à mettre de côté',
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
  /** Sports pratiqués et objectif, pour le coach. */
  sport: SportProfile | null;
  firstName: string | null;
  units: 'metric' | 'imperial';
  widgets: { id: WidgetId; isVisible: boolean; isWide: boolean }[];
  keyMetrics: MetricId[];
  isSidebarCollapsed: boolean;
  notifications: Record<NotificationKind, boolean>;
  analysis: Record<DataCategory, boolean>;
  /** L'IA rédige le récapitulatif dès l'ouverture de l'accueil. */
  isBriefingAutomatic: boolean;
  /** L'IA retient les points importants des échanges. */
  isMemoryActive: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  profile: null,
  sport: null,
  firstName: null,
  units: 'metric',
  widgets: (Object.keys(WIDGETS) as WidgetId[]).map((id) => ({
    id,
    // Le reste s'ajoute avec « Personnaliser » : chaque rubrique a déjà sa page.
    isVisible: id === 'report' || id === 'goals',
    isWide: id === 'report' || id === 'load',
  })),
  keyMetrics: ['recovery', 'sleepDuration', 'energySpent', 'weight'],
  isSidebarCollapsed: false,
  notifications: { report: true, activity: true, goal: true, saving: true, trend: true },
  analysis: { sleep: true, activity: true, nutrition: true, body: true, medical: true },
  isBriefingAutomatic: true,
  isMemoryActive: true,
};

const FIRST_WIDGETS = 'report,activity,sleep,nutrition,hydration,body,evolution,load,heart,goals';
const FIRST_KEY_METRICS = 'energySpent,energyIntake,sleepDuration,recovery,weight,bodyFat';

/** Remplace la première disposition d'origine, trop chargée, si elle n'a jamais été personnalisée. */
export function renewLayout({
  widgets,
  keyMetrics,
}: Pick<Settings, 'widgets' | 'keyMetrics'>): Pick<Settings, 'widgets' | 'keyMetrics'> {
  const first = widgets.filter(({ id }) => FIRST_WIDGETS.split(',').includes(id));
  const isFirstLayout =
    first.map((widget) => widget.id).join() === FIRST_WIDGETS &&
    first.every(
      ({ id, isVisible, isWide }) => isVisible && isWide === (id === 'report' || id === 'load'),
    );
  return {
    widgets: isFirstLayout ? DEFAULT_SETTINGS.widgets : widgets,
    keyMetrics: keyMetrics.join() === FIRST_KEY_METRICS ? DEFAULT_SETTINGS.keyMetrics : keyMetrics,
  };
}
