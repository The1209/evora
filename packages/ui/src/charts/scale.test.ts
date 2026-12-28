import { describe, expect, it } from 'vitest';
import { niceTicks } from './scale';

describe('niceTicks', () => {
  it('produit des graduations rondes qui couvrent les valeurs', () => {
    expect(niceTicks([75.5, 78.1], false)).toEqual([75, 76, 77, 78, 79]);
    expect(niceTicks([6.65, 8.1], false, 'hours')).toEqual([6.5, 7, 7.5, 8, 8.5]);
    expect(niceTicks([240, 45], true, 'minutes')).toEqual([0, 60, 120, 180, 240]);
    expect(niceTicks([0.1, 0.3], true)).toEqual([0, 0.1, 0.2, 0.3]);
  });

  it('gère les séries vides ou constantes', () => {
    expect(niceTicks([], false)).toEqual([0, 1]);
    expect(niceTicks([5, 5], false).length).toBeGreaterThan(1);
  });
});
