import { describe, expect, it } from 'vitest';
import {
  addDays,
  ageOn,
  dayKeyInTimeZone,
  diffDays,
  eachDay,
  minutesOfDay,
  startOfWeek,
  zonedTimeToInstant,
} from './dates';

describe('dates calendaires', () => {
  it("traverse les changements d'heure et les années bissextiles", () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(diffDays('2026-10-24', '2026-10-26')).toBe(2);
    expect(eachDay('2026-12-30', '2027-01-02')).toHaveLength(4);
    expect(eachDay('2026-01-02', '2026-01-01')).toEqual([]);
  });

  it('commence la semaine le lundi', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21');
    expect(startOfWeek('2026-12-28')).toBe('2026-12-28');
  });

  it('refuse une date invalide', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
    expect(() => addDays('28/12/2026', 1)).toThrow(RangeError);
  });

  it("calcule l'âge avant et après l'anniversaire", () => {
    expect(ageOn('1991-04-18', '2026-04-17')).toBe(34);
    expect(ageOn('1991-04-18', '2026-04-18')).toBe(35);
  });
});

describe('fuseaux horaires', () => {
  it("rattache un instant au jour local de l'utilisateur", () => {
    expect(dayKeyInTimeZone('2026-06-30T22:30:00Z', 'Europe/Paris')).toBe('2026-07-01');
    expect(dayKeyInTimeZone('2026-06-30T22:30:00Z', 'America/New_York')).toBe('2026-06-30');
    expect(minutesOfDay('2026-06-30T22:30:00Z', 'Europe/Paris')).toBe(30);
  });

  it.each([
    ['2026-01-15', 480, '2026-01-15T07:00:00.000Z'],
    ['2026-07-15', 480, '2026-07-15T06:00:00.000Z'],
    ['2026-03-29', 60, '2026-03-29T00:00:00.000Z'],
    ['2026-03-29', 240, '2026-03-29T02:00:00.000Z'],
    ['2026-10-25', 600, '2026-10-25T09:00:00.000Z'],
  ])('convertit %s + %i min', (day, minutes, expected) => {
    expect(zonedTimeToInstant(day, minutes, 'Europe/Paris')).toBe(expected);
  });
});
