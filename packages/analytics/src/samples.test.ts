import { describe, expect, it } from 'vitest';
import { compareSamples } from './samples';

const around = (center: number, count: number) =>
  Array.from({ length: count }, (_, index) => center + (index % 2 ? 1 : -1));

describe('compareSamples', () => {
  it('retient un écart plus grand que les variations quotidiennes', () => {
    expect(compareSamples(around(60, 30), around(55, 30)).change).toBe('up');
    expect(compareSamples(around(50, 30), around(55, 30)).change).toBe('down');
  });

  it('ne retient pas un écart noyé dans les variations', () => {
    expect(compareSamples(around(55.2, 30), around(55, 30)).change).toBe('stable');
    expect(compareSamples(around(55, 30), around(55, 30)).change).toBe('stable');
  });

  it('ignore les jours absents et refuse de conclure sous le minimum', () => {
    const result = compareSamples([...around(60, 8), ...Array(20).fill(null)], around(55, 30));
    expect(result.counts).toEqual({ current: 8, previous: 30 });
    expect(result.current).toBe(60);
    expect(result.change).toBe('unknown');
    expect(compareSamples([], [])).toMatchObject({ current: null, change: 'unknown' });
  });

  it('accepte deux séries constantes et différentes', () => {
    expect(compareSamples(Array(10).fill(2), Array(10).fill(1)).change).toBe('up');
  });
});
