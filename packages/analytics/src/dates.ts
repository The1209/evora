import type { DayKey } from '@health/types';

const DAY_MS = 86_400_000;

/** Les dates calendaires sont manipulées à midi UTC : aucun changement d'heure ne les décale. */
function toUtcNoon(day: DayKey): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new RangeError(`Date calendaire invalide : ${day}`);
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  if (new Date(time).toISOString().slice(0, 10) !== day) {
    throw new RangeError(`Date calendaire invalide : ${day}`);
  }
  return time;
}

export function addDays(day: DayKey, count: number): DayKey {
  return new Date(toUtcNoon(day) + count * DAY_MS).toISOString().slice(0, 10);
}

/** Nombre de jours de `from` à `to`. */
export function diffDays(from: DayKey, to: DayKey): number {
  return Math.round((toUtcNoon(to) - toUtcNoon(from)) / DAY_MS);
}

export function eachDay(from: DayKey, to: DayKey): DayKey[] {
  const length = diffDays(from, to) + 1;
  return length <= 0 ? [] : Array.from({ length }, (_, index) => addDays(from, index));
}

/** 0 = lundi … 6 = dimanche. */
export function weekdayIndex(day: DayKey): number {
  return (new Date(toUtcNoon(day)).getUTCDay() + 6) % 7;
}

export function startOfWeek(day: DayKey): DayKey {
  return addDays(day, -weekdayIndex(day));
}

/** Jour calendaire d'un instant dans le fuseau de l'utilisateur. */
export function dayKeyInTimeZone(instant: Date | string, timeZone: string): DayKey {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instant));
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

/** Minutes écoulées depuis minuit, heure locale du fuseau. */
export function minutesOfDay(instant: Date | string, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return read('hour') * 60 + read('minute');
}

/** Convertit une heure locale en instant UTC, changements d'heure compris. */
export function zonedTimeToInstant(day: DayKey, minutes: number, timeZone: string): string {
  const wallClock = toUtcNoon(day) - DAY_MS / 2 + minutes * 60_000;
  const offsetAt = (time: number) => {
    const local = dayKeyInTimeZone(new Date(time), timeZone);
    const localTime = toUtcNoon(local) - DAY_MS / 2;
    return localTime + minutesOfDay(new Date(time), timeZone) * 60_000 - time;
  };
  // Deux passes : la première estimation peut tomber de l'autre côté d'un changement d'heure.
  const estimate = wallClock - offsetAt(wallClock);
  return new Date(wallClock - offsetAt(estimate)).toISOString();
}

export function ageOn(birthDate: DayKey, day: DayKey): number {
  const years = Number(day.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return day.slice(5) < birthDate.slice(5) ? years - 1 : years;
}
