import { correlate, sleepMinutes } from '@health/analytics';
import { describe, expect, it } from 'vitest';
import { buildActivitySamples, buildDemoDataset, buildSleepSegments, DEMO_DAYS } from './index';

const TODAY = '2026-12-28';
const data = buildDemoDataset(TODAY);

describe('jeu de démonstration', () => {
  it('est reproductible et signalé comme fictif', () => {
    expect(data.isDemo).toBe(true);
    expect(buildDemoDataset(TODAY)).toEqual(data);
    expect(data.days).toHaveLength(DEMO_DAYS);
    expect(data.days.at(-1)).toMatchObject({ date: TODAY, isPartial: true });
  });

  it('contient des trous et des doublons résolus', () => {
    expect(data.days.some((day) => day.hrvMs === null)).toBe(true);
    expect(data.activities.some((activity) => activity.duplicateSources.includes('strava'))).toBe(
      true,
    );
    expect(new Set(data.activities.map((activity) => activity.date)).size).toBe(
      data.activities.length,
    );
  });

  it('reste dans des ordres de grandeur plausibles', () => {
    for (const night of data.nights) {
      const inBed = (Date.parse(night.endAt) - Date.parse(night.startAt)) / 60_000;
      expect(inBed).toBe(sleepMinutes(night) + night.minutes.awake);
    }
    for (const day of data.days.slice(0, -1)) {
      const spent = day.activeKcal! + day.restingKcal!;
      expect(spent).toBeGreaterThan(1800);
      expect(spent).toBeLessThan(5500);
    }
  });

  it('découpe chaque nuit sans perdre de minutes', () => {
    for (const night of data.nights.slice(-60)) {
      const segments = buildSleepSegments(night);
      expect(segments.filter((segment) => segment.stage === 'awake')).toHaveLength(
        night.awakenings,
      );
      for (const stage of ['deep', 'light', 'rem', 'awake'] as const) {
        const minutes = segments
          .filter((segment) => segment.stage === stage)
          .reduce((total, segment) => total + segment.durationMinutes, 0);
        expect(minutes).toBe(night.minutes[stage]);
      }
    }
  });

  it('produit des séances cohérentes avec leur résumé', () => {
    const run = data.activities.find((activity) => activity.sport === 'run')!;
    const samples = buildActivitySamples(run);
    expect(samples.at(-1)!.distanceMeters).toBeCloseTo(run.distanceMeters!, 3);
    expect(samples.at(-1)!.elapsedSeconds).toBe(run.durationSeconds);
    expect(run.zoneSeconds!.reduce((a, b) => a + b)).toBeCloseTo(run.durationSeconds, 0);
  });

  it('contient la relation attendue entre alcool et VFC du lendemain', () => {
    const alcohol = data.days.map((day) => ({ date: day.date, value: day.alcoholUnits }));
    const hrv = data.days.map((day) => ({ date: day.date, value: day.hrvMs }));
    expect(correlate(alcohol, hrv, 1)).toMatchObject({ status: 'relation' });
  });
});
