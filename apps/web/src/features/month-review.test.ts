import { assembleDataset } from '@health/analytics';
import { buildTestDataset } from '@health/test-data';
import type { Goal } from '@health/types';
import { describe, expect, it } from 'vitest';
import { FOODS } from '@/data/foods';
import { budgetOf, EMPTY_ENTRIES, mergeHealth, type Health } from '@/data/health';
import { DEFAULT_SETTINGS } from '@/data/settings';
import { createFormatter, ofMonth } from '@/lib/format';
import { monthReview, monthToReview } from './month-review';
import { buildNotifications } from './notifications';

const format = createFormatter('metric', 'Europe/Paris');
const build = (today: string) => mergeHealth(buildTestDataset(today, FOODS), EMPTY_ENTRIES, 'Alex');
const base = build('2027-01-02');

/** Fixe le stress et la fréquence au repos de chaque mois, avec une variation quotidienne. */
const withMonths = (december: number, november: number, goals: Goal[] = []): Health => ({
  ...base,
  goals,
  days: base.days.map((day, index) => {
    const level = day.date.startsWith('2026-12') ? december : november;
    return { ...day, stress: level + (index % 2), restingHeartRate: 50 + (index % 2) };
  }),
});
const row = (health: Health, metric: string) =>
  monthReview(health, -1, format)!.rows.find((item) => item.metric === metric)!;

describe('monthReview', () => {
  it('compare le mois civil terminé au précédent', () => {
    const review = monthReview(base, -1, format)!;
    expect([review.from, review.to]).toEqual(['2026-12-01', '2026-12-31']);
    expect([review.previous.from, review.previous.to]).toEqual(['2026-11-01', '2026-11-30']);
    expect(review.isOngoing).toBe(false);
  });

  it('range une baisse du stress dans ce qui a bien été, une hausse dans le reste', () => {
    const calmer = monthReview(withMonths(30, 45), -1, format)!;
    expect(calmer.wentWell.join()).toContain('Stress : 31 / 100');
    expect(calmer.wentWell.join()).toContain('−15 par rapport à novembre 2026');
    const tenser = monthReview(withMonths(45, 30), -1, format)!;
    expect(tenser.wentLessWell.join()).toContain('Stress');
    expect(tenser.nextSteps.join()).toContain('dix minutes calmes');
    expect(row(withMonths(45, 30), 'restingHeartRate').verdict).toBe('stable');
  });

  it('donne trois pistes au plus, sans cause ni note globale', () => {
    const review = monthReview(withMonths(45, 30), -1, format)!;
    expect(review.nextSteps.length).toBeLessThanOrEqual(3);
    expect(JSON.stringify(review)).not.toMatch(/parce que|à cause|diagnostic|score global/i);
  });

  it('juge le poids selon l’objectif, et reste neutre sans objectif', () => {
    const goal: Goal = {
      id: 'g',
      metric: 'weight',
      cadence: 'trend',
      startValue: 80,
      target: 60,
      startDate: '2026-10-01',
      deadline: null,
    };
    const lighter = (goals: Goal[]): Health => ({
      ...base,
      goals,
      body: base.body.map((item, index) => ({
        ...item,
        weightKg: (item.date.startsWith('2026-12') ? 75 : 78) + (index % 2) / 10,
      })),
    });
    expect(row(lighter([goal]), 'weight').verdict).toBe('better');
    expect(row(lighter([{ ...goal, target: 90 }]), 'weight').verdict).toBe('worse');
    expect(row(lighter([]), 'weight').verdict).toBe('different');
  });

  it('évalue un objectif quotidien sur le mois entier', () => {
    const goal: Goal = {
      id: 'g',
      metric: 'sleepDuration',
      cadence: 'daily',
      startValue: null,
      target: 12,
      startDate: '2026-11-01',
      deadline: null,
    };
    const review = monthReview(withMonths(30, 30, [goal]), -1, format)!;
    expect(review.wentLessWell.join()).toContain('Objectif durée du sommeil non atteint');
    const recent = monthReview(
      withMonths(30, 30, [{ ...goal, startDate: '2026-12-20' }]),
      -1,
      format,
    )!;
    expect(recent.wentLessWell.join()).not.toContain('Objectif');
  });

  it('signale un mois sans mesures au lieu de conclure', () => {
    const nothing = mergeHealth(
      assembleDataset({
        records: [],
        connections: [],
        profile: base.profile,
        today: '2027-01-02',
      }),
      EMPTY_ENTRIES,
      'Alex',
    );
    const review = monthReview(nothing, -1, format);
    expect(review?.hasContent ?? false).toBe(false);
    expect(review?.nextSteps ?? []).toEqual([]);
  });
});

it('accorde le nom du mois', () => {
  expect(ofMonth('2026-08-01')).toBe('d’août 2026');
  expect(ofMonth('2026-12-01')).toBe('de décembre 2026');
});

describe('annonce du récapitulatif', () => {
  it('apparaît les trois derniers jours du mois et la première semaine du suivant', () => {
    expect(monthToReview('2026-12-27')).toBeNull();
    expect(monthToReview('2026-12-28')).toBe(0);
    expect(monthToReview('2026-12-31')).toBe(0);
    expect(monthToReview('2027-01-01')).toBe(-1);
    expect(monthToReview('2027-01-07')).toBe(-1);
    expect(monthToReview('2027-01-08')).toBeNull();
    expect(monthToReview('2027-02-25')).toBe(0);
  });

  it('notifie une fois le mois terminé, pas avant', () => {
    const ids = (health: Health) =>
      buildNotifications(health, DEFAULT_SETTINGS, budgetOf(EMPTY_ENTRIES)).map(({ id }) => id);
    expect(ids(base)).toContain('report-month-2026-12');
    expect(ids(build('2026-12-28')).join()).not.toContain('report-month');
  });
});
