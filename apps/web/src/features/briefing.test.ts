import type { Moment } from '@health/evolution';
import { buildTestDataset } from '@health/test-data';
import { describe, expect, it } from 'vitest';
import { FOODS } from '@/data/foods';
import { EMPTY_ENTRIES, mergeHealth, type Health } from '@/data/health';
import { DEFAULT_SETTINGS } from '@/data/settings';
import { createFormatter } from '@/lib/format';
import { buildBriefing } from './briefing';

const TODAY = '2026-12-28';
const health = mergeHealth(buildTestDataset(TODAY, FOODS), EMPTY_ENTRIES, 'Alex');
const format = createFormatter('metric', 'Europe/Paris');
const build = (moment: Moment, { date = TODAY, data = health, settings = DEFAULT_SETTINGS } = {}) =>
  buildBriefing(data, EMPTY_ENTRIES, settings, format, date, moment);
const keys = (result: ReturnType<typeof build>) => result.facts.map(({ key }) => key);
const lastSport = health.activities.at(-1)!.date;

describe('constats du récapitulatif', () => {
  it('parle de la nuit le matin, de la journée ensuite', () => {
    expect(keys(build('morning'))).toEqual(
      expect.arrayContaining(['sleepDuration', 'hrv', 'restingHeartRate', 'recovery']),
    );
    const evening = keys(build('evening', { date: lastSport }));
    expect(evening).toContain('steps');
    expect(evening.some((key) => key.startsWith('sport-'))).toBe(true);
    expect(evening).not.toContain('hrv');
    expect(evening).not.toContain('no-sport');
    expect(keys(build('evening'))).toEqual(expect.arrayContaining(['no-sport', 'sleepDuration']));
  });

  it('donne toujours un conseil, et aucun chiffre au modèle', () => {
    for (const moment of ['morning', 'day', 'evening'] as const) {
      for (const date of [TODAY, lastSport]) {
        const { facts, advice } = build(moment, { date });
        expect(advice.length).toBeGreaterThan(0);
        for (const { sentence } of facts) expect(sentence ?? '').not.toMatch(/\d/);
      }
    }
  });

  it('ne transmet pas une séance Strava, ni la récupération qui en dépend', () => {
    const data: Health = {
      ...health,
      activities: health.activities.map((item) => ({ ...item, source: 'strava' })),
    };
    const { facts } = build('evening', { date: lastSport, data });
    expect(facts.filter(({ key }) => key.startsWith('sport-'))).toSatisfy(
      (items: typeof facts) => items.length > 0 && items.every(({ isShared }) => !isShared),
    );
    const morning = build('morning', { data }).facts;
    expect(morning.find(({ key }) => key === 'recovery')?.isShared).toBe(false);
  });

  it('respecte les catégories coupées et n’invente rien sans mesure', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      analysis: { ...DEFAULT_SETTINGS.analysis, sleep: false, activity: false, nutrition: false },
    };
    for (const moment of ['morning', 'day', 'evening'] as const) {
      expect(build(moment, { settings }).facts).toEqual([]);
    }
  });

  it('ne conseille pas une séance un jour où le programme prévoit du repos', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      sport: {
        sports: [{ sport: 'tennis' as const, perWeek: 2 }],
        level: 'regular' as const,
        goal: 'health' as const,
        days: [],
        notes: '',
      },
    };
    const { facts, advice } = build('morning', { settings });
    expect(facts.find(({ key }) => key === 'plan-0')?.value).toBe('Repos');
    expect(advice[0]).toBe('easyDay');
  });
});
