import { describe, expect, it } from 'vitest';
import { correlate, MIN_PAIRS } from './correlation';
import { addDays } from './dates';
import { aggregate, comparePeriods } from './periods';
import {
  linearTrend,
  mean,
  median,
  movingAverage,
  percentChange,
  standardDeviation,
  type Point,
} from './stats';
import { convert } from './units';

const series = (length: number, value: (index: number) => number | null): Point[] =>
  Array.from({ length }, (_, index) => ({
    date: addDays('2026-01-01', index),
    value: value(index),
  }));

describe('statistiques descriptives', () => {
  it('ignore les valeurs absentes sans les compter comme zéro', () => {
    expect(mean([10, null, 20])).toBe(15);
    expect(mean([null])).toBeNull();
    expect(median([5, null, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
    expect(standardDeviation([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(standardDeviation([1])).toBeNull();
  });

  it('ne calcule pas de variation sans référence', () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(null, 10)).toBeNull();
  });
});

describe('movingAverage', () => {
  it('utilise une fenêtre calendaire', () => {
    const points: Point[] = [
      { date: '2026-01-01', value: 10 },
      { date: '2026-01-02', value: 20 },
      { date: '2026-01-20', value: 100 },
    ];
    expect(movingAverage(points, 7).map((point) => point.value)).toEqual([null, 15, null]);
  });
});

describe('linearTrend', () => {
  it('mesure une pente par semaine', () => {
    const trend = linearTrend(series(30, (i) => 80 - i * 0.1))!;
    expect(trend.perWeek).toBeCloseTo(-0.7);
    expect(trend.isSignificant).toBe(true);
  });

  it('ne conclut pas sur du bruit ni sur trop peu de mesures', () => {
    expect(linearTrend(series(30, (i) => (i % 2 ? 1 : -1)))!.isSignificant).toBe(false);
    expect(linearTrend(series(6, (i) => i))).toBeNull();
    expect(
      linearTrend(Array.from({ length: 8 }, () => ({ date: '2026-01-01', value: 1 }))),
    ).toBeNull();
  });
});

describe('correlate', () => {
  it('refuse de conclure sous le minimum de jours communs', () => {
    const x = series(MIN_PAIRS - 1, (i) => i);
    expect(correlate(x, x).status).toBe('insufficient-data');
  });

  it('détecte une relation décalée au lendemain', () => {
    const x = series(60, (i) => (i * 7) % 13);
    const y = series(61, (i) => (i === 0 ? null : -(((i - 1) * 7) % 13)));
    const result = correlate(x, y, 1);
    expect(result).toMatchObject({ status: 'relation', strength: 'strong', pairs: 60 });
    expect(result.rho).toBeCloseTo(-1);
  });

  it('résiste à une valeur aberrante', () => {
    const x = series(60, (i) => (i === 59 ? 1e6 : (i * 17) % 31));
    const y = series(60, (i) => (i === 59 ? 1e6 : (i * 23) % 29));
    expect(correlate(x, y).status).toBe('no-relation');
  });

  it('ne conclut pas pour une série constante', () => {
    expect(
      correlate(
        series(60, () => 1),
        series(60, (i) => i),
      ).status,
    ).toBe('insufficient-data');
  });
});

describe('comparePeriods', () => {
  it('compare à la période précédente de même durée et indique la couverture', () => {
    const points = series(14, (i) => (i === 13 ? null : i < 7 ? 10 : 12));
    expect(comparePeriods(points, '2026-01-08', '2026-01-14')).toEqual({
      current: 12,
      previous: 10,
      difference: 2,
      percent: 20,
      coverage: 6,
      length: 7,
    });
    expect(comparePeriods(points, '2026-01-01', '2026-01-07').difference).toBeNull();
  });
});

describe('convert', () => {
  it('convertit et refuse les dimensions incompatibles', () => {
    expect(convert(1, 'lb', 'kg')).toBeCloseTo(0.4536, 4);
    expect(convert(10, 'm/s', 'km/h')).toBeCloseTo(36);
    expect(convert(1500, 'ml', 'l')).toBe(1.5);
    expect(convert(1, 'kcal', 'kJ')).toBeCloseTo(4.184);
    expect(() => convert(1, 'kg', 'm')).toThrow(TypeError);
  });
});

describe('aggregate', () => {
  it('regroupe par semaine civile et par mois sans inventer de valeur', () => {
    const points = series(35, (i) => (i < 4 ? null : 2));
    // Le 1er janvier 2026 est un jeudi : la première semaine ne contient que des absences.
    expect(aggregate(points, 'week').slice(0, 2)).toEqual([
      { date: '2025-12-29', value: null },
      { date: '2026-01-05', value: 2 },
    ]);
    expect(aggregate(points, 'month', 'sum')).toEqual([
      { date: '2026-01-01', value: 54 },
      { date: '2026-02-01', value: 8 },
    ]);
    expect(aggregate(points, 'day')).toHaveLength(35);
  });
});
