import type { SportProfile } from '@health/evolution';
import { buildTestDataset } from '@health/test-data';
import { describe, expect, it } from 'vitest';
import { FOODS } from '@/data/foods';
import { EMPTY_ENTRIES, mergeHealth, type Health } from '@/data/health';
import { DEFAULT_SETTINGS } from '@/data/settings';
import { buildSituation } from './coach';

const TODAY = '2026-12-28';
const base = mergeHealth(buildTestDataset(TODAY, FOODS), EMPTY_ENTRIES, 'Alex');
const as = (source: 'garmin' | 'strava'): Health => ({
  ...base,
  activities: base.activities.map((activity) => ({ ...activity, source })),
});
const profile: SportProfile = {
  sports: [{ sport: 'tennis', perWeek: 2 }],
  level: 'regular',
  goal: 'health',
  days: [0, 1, 2, 3, 4, 5, 6],
  notes: '',
};

describe('situation transmise au coach', () => {
  it('résume 28 jours, sans position ni nom de séance', () => {
    const { situation, excludedStrava } = buildSituation(
      as('garmin'),
      EMPTY_ENTRIES,
      DEFAULT_SETTINGS,
      profile,
    );
    expect(excludedStrava).toBe(0);
    expect(situation.sessions.length).toBeGreaterThan(0);
    expect(Object.keys(situation.sessions[0]!).sort()).toEqual([
      'date',
      'load',
      'minutes',
      'sport',
    ]);
    expect(situation.recovery).not.toBeNull();
    expect(situation.loadRatio).not.toBeNull();
  });

  it('ne transmet rien de Strava, pas même la charge', () => {
    const { situation, excludedStrava } = buildSituation(
      as('strava'),
      EMPTY_ENTRIES,
      DEFAULT_SETTINGS,
      profile,
    );
    expect(excludedStrava).toBeGreaterThan(0);
    expect(situation.sessions).toEqual([]);
    const withLoad = buildSituation(as('garmin'), EMPTY_ENTRIES, DEFAULT_SETTINGS, profile);
    expect(situation.loadRatio).not.toBe(withLoad.situation.loadRatio);
  });

  it('respecte les catégories désactivées', () => {
    const feelings = {
      [TODAY]: { energy: 2, fatigue: 5, motivation: null, soreness: 4, stress: 3, mood: 2 },
    };
    const { situation } = buildSituation(
      as('garmin'),
      { feelings },
      {
        analysis: { ...DEFAULT_SETTINGS.analysis, sleep: false, activity: false },
      },
      profile,
    );
    expect(situation).toMatchObject({
      recovery: null,
      sleepMinutes: null,
      usualSleepMinutes: null,
      hrvMs: null,
      fatigue: null,
      sessions: [],
    });
  });
});
