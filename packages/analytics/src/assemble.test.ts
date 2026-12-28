import type { ActivityRecord, DailyRecord, SourceConnection, StoredRecord } from '@health/types';
import { describe, expect, it } from 'vitest';
import { assembleDataset, NO_MEASURE } from './assemble';
import { summarizeTrack } from './track';

const TODAY = '2026-12-28';
const profile = {
  firstName: 'Alex',
  birthDate: '1991-04-18',
  sex: 'male' as const,
  heightCm: 181,
  maxHeartRate: 190,
  timeZone: 'Europe/Paris',
};
const imported = (source: SourceConnection['source'], day = '2026-12-27'): SourceConnection => ({
  source,
  lastImportAt: `${day}T12:00:00Z`,
  fileName: 'export.zip',
});
const assemble = (records: StoredRecord[], connections: SourceConnection[] = []) =>
  assembleDataset({ records, connections, profile, today: TODAY });
const daily = (
  source: StoredRecord['source'],
  date: string,
  values: Partial<DailyRecord>,
): StoredRecord => ({ source, kind: 'daily', key: date, data: { ...NO_MEASURE, date, ...values } });
const session = (
  source: StoredRecord['source'],
  startAt: string,
  values: Partial<ActivityRecord> = {},
): StoredRecord => ({
  source,
  kind: 'activity',
  key: startAt,
  data: {
    externalId: startAt,
    sport: 'run',
    title: 'Course',
    date: startAt.slice(0, 10),
    startAt,
    durationSeconds: 1800,
    distanceMeters: 5000,
    elevationGainMeters: null,
    activeKcal: null,
    averageHeartRate: null,
    maxHeartRate: null,
    vo2Max: null,
    heartRateHistogram: [[120, 1800]],
    ...values,
  },
});

describe('assembleDataset', () => {
  it('sans import, tout est absent et rien n’est nul au sens de zéro', () => {
    const dataset = assemble([]);
    expect(dataset.days).toHaveLength(60);
    expect(dataset.days.at(-1)).toEqual({
      ...NO_MEASURE,
      date: TODAY,
      isPartial: true,
      trainingLoad: null,
      hydrationMl: null,
      alcoholUnits: null,
    });
    expect(dataset.trainingCoverage).toBeNull();
  });

  it('garde les apports importés tels quels, sans combler les nutriments absents', () => {
    const intake = {
      app: 'Virtuafood',
      kcal: 1200,
      protein: 75,
      carbs: null,
      fat: 12,
      fiber: null,
      sugar: null,
    };
    const { nutrition } = assemble([
      {
        source: 'apple-health',
        kind: 'nutrition',
        key: '2026-12-20',
        data: { ...intake, date: '2026-12-20' },
      },
    ]);
    expect(nutrition).toEqual([{ ...intake, date: '2026-12-20', source: 'apple-health' }]);
  });

  it('prend chaque mesure à une seule source, sans additionner', () => {
    const { days, dailySources } = assemble([
      daily('apple-health', '2026-12-20', { steps: 8000, restingHeartRate: 55 }),
      daily('garmin', '2026-12-20', { steps: 9000 }),
    ]);
    expect(days.find((day) => day.date === '2026-12-20')).toMatchObject({
      steps: 9000,
      restingHeartRate: 55,
    });
    expect(dailySources).toEqual({
      steps: ['garmin', 'apple-health'],
      restingHeartRate: ['apple-health'],
    });
  });

  it('ne mélange pas les variabilités cardiaques de Garmin et d’Apple', () => {
    const { days, dailySources } = assemble([
      daily('apple-health', '2026-12-19', { hrvMs: 40, steps: 100 }),
      daily('garmin', '2026-12-20', { hrvMs: 60 }),
    ]);
    expect(days.find((day) => day.date === '2026-12-19')).toMatchObject({
      hrvMs: null,
      steps: 100,
    });
    expect(days.find((day) => day.date === '2026-12-20')).toMatchObject({ hrvMs: 60 });
    expect(dailySources.hrvMs).toEqual(['garmin']);
  });

  it('distingue repos, séance sans cardio et période non couverte', () => {
    const { days, trainingCoverage } = assemble(
      [
        session('garmin', '2026-12-20T09:00:00.000Z'),
        session('garmin', '2026-12-22T09:00:00.000Z', { heartRateHistogram: null }),
      ],
      [imported('garmin', '2026-12-24')],
    );
    const load = (date: string) => days.find((day) => day.date === date)!.trainingLoad;
    expect(load('2026-12-19')).toBeNull();
    // 120 bpm sur 190 : zone 2, soit 2 points par minute.
    expect(load('2026-12-20')).toBe(60);
    expect(load('2026-12-21')).toBe(0);
    expect(load('2026-12-22')).toBeNull();
    expect(load('2026-12-25')).toBeNull();
    expect(trainingCoverage).toEqual({ from: '2026-12-20', to: '2026-12-24' });
  });

  it('exclut des moyennes le jour de l’export, où les pas étaient incomplets', () => {
    const { days } = assemble(
      [daily('garmin', '2026-12-24', { steps: 900 })],
      [imported('garmin', '2026-12-24'), imported('renpho', '2026-12-26')],
    );
    expect(days.filter((day) => day.isPartial).map((day) => day.date)).toEqual([
      '2026-12-24',
      TODAY,
    ]);
  });

  it('fusionne une séance reçue plusieurs fois, même d’une seule source', () => {
    const { activities } = assemble([
      session('apple-health', '2026-12-20T09:00:00.000Z'),
      session('apple-health', '2026-12-20T09:00:20.000Z'),
      session('garmin', '2026-12-20T09:00:05.000Z'),
      session('garmin', '2026-12-20T17:00:00.000Z'),
    ]);
    expect(activities.map(({ source, duplicateSources }) => [source, duplicateSources])).toEqual([
      ['garmin', []],
      ['garmin', ['apple-health']],
    ]);
  });

  it('garde la pesée la plus détaillée quand deux sources la transmettent', () => {
    const weighing = (
      source: StoredRecord['source'],
      time: string,
      muscleMassKg: number | null,
    ): StoredRecord => ({
      source,
      kind: 'body',
      key: time,
      data: {
        date: '2026-12-20',
        measuredAt: `2026-12-20T${time}.000Z`,
        weightKg: 75.4,
        bodyFatPercent: 18,
        muscleMassKg,
        waterPercent: null,
        boneMassKg: null,
        visceralFat: null,
      },
    });
    const { body } = assemble([
      weighing('apple-health', '06:10:12', null),
      weighing('renpho', '06:10:00', 58),
      weighing('renpho', '18:00:00', 58),
    ]);
    expect(body.map((item) => [item.source, item.measuredAt.slice(11, 16)])).toEqual([
      ['renpho', '06:10'],
      ['renpho', '18:00'],
    ]);
  });
});

describe('summarizeTrack', () => {
  it('ignore les pauses et le bruit de l’altimètre', () => {
    const point = (seconds: number, altitudeMeters: number, heartRate: number | null) => ({
      time: seconds * 1000,
      latitude: null,
      longitude: null,
      altitudeMeters,
      heartRate,
      distanceMeters: seconds,
    });
    const summary = summarizeTrack([
      point(0, 100, 120),
      point(10, 101, 120),
      point(20, 100, 150),
      point(620, 110, null),
    ]);
    expect(summary).toMatchObject({
      elevationGainMeters: 10,
      averageHeartRate: 130,
      heartRateHistogram: [[120, 20]],
      distanceMeters: 620,
    });
  });

  it('un enregistrement vide ne donne que des absences', () => {
    expect(summarizeTrack([])).toEqual({
      distanceMeters: null,
      elevationGainMeters: null,
      averageHeartRate: null,
      maxHeartRate: null,
      heartRateHistogram: null,
      samples: [],
    });
  });
});
