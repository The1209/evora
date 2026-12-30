import { convert, minutesOfDay } from '@health/analytics';
import type { DayKey, SourceId, Sport } from '@health/types';
import { BRAND } from '@/config/brand';

/** Nature d'une grandeur, dans son unité canonique, qui détermine son affichage. */
export type Quantity =
  | 'mass'
  | 'percent'
  | 'hours'
  | 'minutes'
  | 'score'
  | 'milliseconds'
  | 'heartRate'
  | 'count'
  | 'energy'
  | 'grams'
  | 'liters'
  | 'drinks'
  | 'load'
  | 'kilometers'
  | 'meters';

export interface FormattedValue {
  value: string;
  unit: string;
}

const numberFormats = new Map<number, Intl.NumberFormat>();

export function formatNumber(value: number, digits = 0): string {
  let formatter = numberFormats.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat(BRAND.locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    numberFormats.set(digits, formatter);
  }
  return formatter
    .format(Object.is(Math.round(value * 10 ** digits), -0) ? 0 : value)
    .replace('-', '−');
}

/** Montant en euros, avec les centimes seulement s'il y en a. */
export function formatMoney(cents: number): string {
  const hasCents = Math.round(cents) % 100 !== 0;
  return `${formatNumber(cents / 100, hasCents ? 2 : 0)}\u00A0€`;
}

/** 7,4 h → « 7 h 24 » ; moins d'une heure → « 35 min ». */
export function formatMinutes(minutes: number): string {
  const total = Math.round(Math.abs(minutes));
  const sign = minutes < 0 && total > 0 ? '−' : '';
  const hours = Math.floor(total / 60);
  return hours === 0
    ? `${sign}${total} min`
    : `${sign}${hours} h ${String(total % 60).padStart(2, '0')}`;
}

const PLAIN: Partial<Record<Quantity, { unit: string; digits: number }>> = {
  percent: { unit: '%', digits: 1 },
  score: { unit: '/ 100', digits: 0 },
  milliseconds: { unit: 'ms', digits: 0 },
  heartRate: { unit: 'bpm', digits: 0 },
  count: { unit: '', digits: 0 },
  energy: { unit: 'kcal', digits: 0 },
  grams: { unit: 'g', digits: 0 },
  liters: { unit: 'L', digits: 1 },
  drinks: { unit: 'verres', digits: 1 },
  load: { unit: 'pts', digits: 0 },
};

function dayFormat(day: DayKey, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(BRAND.locale, { ...options, timeZone: 'UTC' }).format(
    new Date(`${day}T12:00:00Z`),
  );
}

/** Unité des graduations : les durées se lisent en base 60. */
export const tickUnit = (kind: Quantity) =>
  kind === 'hours' || kind === 'minutes' ? kind : 'decimal';

/** Les tendances sont calculées par semaine et affichées par mois, plus lisibles. */
export const WEEKS_PER_MONTH = 365.25 / 12 / 7;

/** L'heure est celle du profil, pas celle de l'appareil. */
export function greeting(now: Date, timeZone: string): string {
  const hour = minutesOfDay(now, timeZone) / 60;
  return hour >= 5 && hour < 18 ? 'Bonjour' : 'Bonsoir';
}

export const formatDay = {
  short: (day: DayKey) => dayFormat(day, { day: 'numeric', month: 'short' }),
  medium: (day: DayKey) => dayFormat(day, { day: 'numeric', month: 'short', year: 'numeric' }),
  long: (day: DayKey) => dayFormat(day, { weekday: 'long', day: 'numeric', month: 'long' }),
  month: (day: DayKey) => dayFormat(day, { month: 'long', year: 'numeric' }),
  monthShort: (day: DayKey) => dayFormat(day, { month: 'short', year: '2-digit' }),
};

/** « de décembre 2026 », « d’août 2026 ». */
export function ofMonth(day: DayKey): string {
  const month = formatDay.month(day);
  return /^[ao]/.test(month) ? `d’${month}` : `de ${month}`;
}

export function createFormatter(units: 'metric' | 'imperial', timeZone: string) {
  const isImperial = units === 'imperial';

  function quantity(kind: Quantity, value: number): FormattedValue {
    switch (kind) {
      case 'mass':
        return {
          value: formatNumber(isImperial ? convert(value, 'kg', 'lb') : value, 1),
          unit: isImperial ? 'lb' : 'kg',
        };
      case 'kilometers':
        return {
          value: formatNumber(isImperial ? convert(value, 'km', 'mi') : value, 1),
          unit: isImperial ? 'mi' : 'km',
        };
      case 'meters':
        return {
          value: formatNumber(isImperial ? convert(value, 'm', 'ft') : value),
          unit: isImperial ? 'ft' : 'm',
        };
      case 'hours':
        return { value: formatMinutes(value * 60), unit: '' };
      case 'minutes':
        return { value: formatMinutes(value), unit: '' };
      default: {
        const { unit, digits } = PLAIN[kind]!;
        return { value: formatNumber(value, digits), unit };
      }
    }
  }

  const text = (kind: Quantity, value: number) => {
    const formatted = quantity(kind, value);
    return formatted.unit ? `${formatted.value} ${formatted.unit}` : formatted.value;
  };

  return {
    quantity,
    text,
    /** Écart signé, dans l'unité de la grandeur. */
    delta: (kind: Quantity, value: number) =>
      `${value > 0 ? '+' : ''}${text(kind === 'score' ? 'count' : kind, value)}`,
    /** Allure en minutes par kilomètre ou par mile. */
    pace: (secondsPerKm: number) => {
      const total = Math.round(isImperial ? secondsPerKm * 1.609344 : secondsPerKm);
      return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /${isImperial ? 'mi' : 'km'}`;
    },
    speed: (metersPerSecond: number) =>
      isImperial
        ? `${formatNumber(convert(metersPerSecond, 'm/s', 'km/h') / 1.609344, 1)} mph`
        : `${formatNumber(convert(metersPerSecond, 'm/s', 'km/h'), 1)} km/h`,
    clock: (instant: string) =>
      new Intl.DateTimeFormat(BRAND.locale, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone,
      }).format(new Date(instant)),
    dateTime: (instant: string) =>
      new Intl.DateTimeFormat(BRAND.locale, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone,
      }).format(new Date(instant)),
  };
}

export type Formatter = ReturnType<typeof createFormatter>;

export const SPORT_LABELS: Record<Sport, string> = {
  run: 'Course à pied',
  trail: 'Trail',
  ride: 'Vélo',
  hike: 'Randonnée',
  walk: 'Marche',
  swim: 'Natation',
  strength: 'Musculation',
  ski: 'Ski',
  team: 'Sport collectif',
  other: 'Autre',
};

export const SOURCE_LABELS: Record<SourceId, string> = {
  garmin: 'Garmin',
  renpho: 'RENPHO',
  strava: 'Strava',
  'apple-health': 'Apple Santé',
  'google-health': 'Google Health',
  whoop: 'WHOOP',
  oura: 'Oura',
  withings: 'Withings',
  polar: 'Polar',
  file: 'Fichiers importés',
  manual: 'Saisie manuelle',
};
