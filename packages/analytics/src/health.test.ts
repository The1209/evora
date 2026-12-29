import type { Activity, ActivitySample, DailySummary, SleepNight } from '@health/types';
import { describe, expect, it } from 'vitest';
import {
  activityTotals,
  computeSplits,
  deduplicateActivities,
  edwardsLoad,
  heartRateZone,
  secondsPerKilometer,
} from './activities';
import { addDays } from './dates';
import {
  bodyMassIndex,
  energyBalance,
  restingMetabolicRate,
  scaleNutrients,
  sumNutrients,
} from './energy';
import { goalProgress, projectGoal, weightGoalWarning } from './goals';
import { bedtimeVariability, estimateRecovery, loadRatio } from './recovery';

const activity = (overrides: Partial<Activity>): Activity => ({
  id: 'a',
  externalId: 'a',
  source: 'garmin',
  duplicateSources: [],
  sport: 'run',
  title: 'Footing',
  date: '2026-05-01',
  startAt: '2026-05-01T16:00:00.000Z',
  durationSeconds: 3600,
  distanceMeters: 10_000,
  elevationGainMeters: 100,
  activeKcal: 700,
  averageHeartRate: 145,
  maxHeartRate: 170,
  zoneSeconds: null,
  trainingLoad: null,
  vo2Max: null,
  ...overrides,
});

describe('déduplication des activités', () => {
  const strava = activity({
    id: 'b',
    source: 'strava',
    sport: 'trail',
    distanceMeters: 10_100,
    startAt: '2026-05-01T16:00:40.000Z',
  });

  it('garde la source prioritaire sans additionner', () => {
    const result = deduplicateActivities([strava, activity({})], ['garmin', 'strava']);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ source: 'garmin', duplicateSources: ['strava'] });
    expect(activityTotals(result)).toMatchObject({
      count: 1,
      distanceMeters: 10_000,
      activeKcal: 700,
    });
    expect(deduplicateActivities([strava, activity({})], ['strava', 'garmin'])[0]?.source).toBe(
      'strava',
    );
  });

  it.each([
    ['autre sport', { sport: 'ride' as const }],
    ['horaire différent', { startAt: '2026-05-01T18:00:00.000Z' }],
    ['distance différente', { distanceMeters: 14_000 }],
  ])('conserve deux séances distinctes : %s', (_, overrides) => {
    expect(deduplicateActivities([activity({}), { ...strava, ...overrides }], [])).toHaveLength(2);
  });

  it('accepte une distance absente', () => {
    expect(
      deduplicateActivities([activity({}), { ...strava, distanceMeters: null }], ['garmin']),
    ).toHaveLength(1);
  });
});

describe('séances', () => {
  it('attribue les zones cardiaques aux bornes', () => {
    expect([80, 100, 120, 140, 160, 180, 200].map((bpm) => heartRateZone(bpm, 200))).toEqual([
      1, 1, 2, 3, 4, 5, 5,
    ]);
    expect(edwardsLoad([600, 600, 0, 0, 600])).toBe(80);
  });

  it("calcule l'allure seulement avec une distance", () => {
    expect(secondsPerKilometer(activity({}))).toBe(360);
    expect(secondsPerKilometer(activity({ distanceMeters: null }))).toBeNull();
  });

  it('découpe en tours, dernier tour partiel compris', () => {
    const samples: ActivitySample[] = Array.from({ length: 26 }, (_, i) => ({
      elapsedSeconds: i * 30,
      distanceMeters: i * 100,
      altitudeMeters: i,
      heartRate: 140,
      speedMps: 3.3,
      x: 0,
      y: 0,
    }));
    const splits = computeSplits(samples, 1000);
    expect(splits.map((split) => Math.round(split.distanceMeters))).toEqual([1000, 1000, 500]);
    expect(splits[0]).toMatchObject({
      durationSeconds: 300,
      averageHeartRate: 140,
      elevationGainMeters: 10,
    });
    expect(computeSplits([], 1000)).toEqual([]);
  });
});

describe('énergie', () => {
  it('estime le métabolisme et le bilan', () => {
    expect(restingMetabolicRate(80, 180, 30, 'male')).toBe(1780);
    expect(restingMetabolicRate(60, 165, 30, 'female')).toBeCloseTo(1320.25);
    expect(bodyMassIndex(81, 180)).toBe(25);
    expect(energyBalance(2200, 2500)).toBe(-300);
    expect(energyBalance(null, 2500)).toBeNull();
  });

  it('met les nutriments à la quantité', () => {
    const oats = scaleNutrients(
      { kcal: 370, protein: 13, carbs: 59, fat: 7, fiber: 10, sugar: 1 },
      50,
    );
    expect(sumNutrients([oats, oats]).kcal).toBe(370);
    expect(sumNutrients([oats, { ...oats, fiber: null }])).toMatchObject({
      kcal: 370,
      fiber: null,
    });
    expect(() => scaleNutrients(oats, -1)).toThrow(RangeError);
  });
});

describe('récupération', () => {
  const build = (length: number, last: Partial<DailySummary> = {}) =>
    Array.from({ length }, (_, i) => ({
      date: addDays('2026-03-01', i),
      hrvMs: 55 + (i % 5),
      restingHeartRate: 50 + (i % 3),
      trainingLoad: 60,
      ...(i === length - 1 ? last : {}),
    })) as DailySummary[];
  const nights: SleepNight[] = [];

  it("n'estime rien sans historique ou sans mesure du jour", () => {
    expect(estimateRecovery(build(10), nights, '2026-03-10')).toBeNull();
    const days = build(40, { hrvMs: null, restingHeartRate: null });
    expect(estimateRecovery(days, nights, days.at(-1)!.date)).toBeNull();
  });

  it('varie dans le bon sens et liste ses facteurs', () => {
    const good = build(40, { hrvMs: 66, restingHeartRate: 47 });
    const bad = build(40, { hrvMs: 45, restingHeartRate: 58 });
    const date = good.at(-1)!.date;
    expect(estimateRecovery(good, nights, date)?.level).toBe('high');
    const low = estimateRecovery(bad, nights, date)!;
    expect(low.level).toBe('low');
    expect(low.factors.map((factor) => factor.key)).toEqual(['hrv', 'restingHeartRate', 'load']);
  });

  it('compare charge récente et habituelle', () => {
    const days = build(40);
    expect(loadRatio(days, days.at(-1)!.date)).toBeCloseTo(1);
    expect(loadRatio(days, days[5]!.date)).toBeNull();
  });

  it('mesure la régularité autour de minuit', () => {
    expect(bedtimeVariability([1430, 10, 1430, 10, 0])).toBeLessThan(12);
    expect(bedtimeVariability([1400])).toBeNull();
  });
});

describe('objectifs', () => {
  it('mesure la progression dans les deux sens, bornée', () => {
    expect(goalProgress(80, 78, 76)).toBe(50);
    expect(goalProgress(5, 12, 10)).toBe(100);
    expect(goalProgress(80, 82, 76)).toBe(0);
    expect(goalProgress(5, 5, 5)).toBe(100);
    expect(goalProgress(5, 4, 5)).toBe(0);
  });

  it('ne projette que si la tendance est exploitable', () => {
    const trend = { perWeek: -0.5, marginPerWeek: 0.1, samples: 30, isSignificant: true };
    const today = '2026-06-01';
    expect(projectGoal(80, 78, 76, trend, today)).toEqual({
      status: 'projected',
      earliest: '2026-06-25',
      latest: '2026-07-06',
    });
    expect(projectGoal(80, 75.9, 76, trend, today).status).toBe('reached');
    expect(projectGoal(80, 78, 76, { ...trend, perWeek: 0.5 }, today).status).toBe('uncertain');
    expect(projectGoal(80, 78, 76, { ...trend, isSignificant: false }, today).status).toBe(
      'uncertain',
    );
    expect(projectGoal(80, 78, 76, null, today).status).toBe('uncertain');
    expect(projectGoal(80, 78, 30, trend, today).status).toBe('uncertain');
    expect(projectGoal(80, 78, 76, { ...trend, marginPerWeek: 0.49 }, today)).toMatchObject({
      latest: null,
    });
  });

  it('signale un objectif de poids imprudent', () => {
    const base = {
      currentKg: 78,
      targetKg: 76,
      heightCm: 181,
      today: '2026-06-01',
      deadline: null,
    };
    expect(weightGoalWarning(base)).toBeNull();
    expect(weightGoalWarning({ ...base, targetKg: 55 })).toBe('target-too-low');
    expect(weightGoalWarning({ ...base, deadline: '2026-06-10' })).toBe('pace-too-fast');
    expect(weightGoalWarning({ ...base, deadline: '2026-09-01' })).toBeNull();
  });
});
