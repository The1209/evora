import { describe, expect, it } from 'vitest';
import { CONNECTORS, searchConnectors } from './index';

describe('catalogue de connecteurs', () => {
  it('a des identifiants uniques', () => {
    expect(new Set(CONNECTORS.map((connector) => connector.id)).size).toBe(CONNECTORS.length);
  });

  it('réserve « disponible » aux imports développés, chacun avec son mode d’emploi', () => {
    const available = CONNECTORS.filter((connector) => connector.availability === 'available');
    expect(available.map((connector) => connector.id).sort()).toEqual([
      'apple-health',
      'apple-watch',
      'garmin',
      'renpho',
      'sport-files',
      'strava',
      'table-files',
    ]);
    for (const connector of CONNECTORS) {
      expect(!!connector.guide?.length).toBe(connector.availability === 'available');
    }
    expect(available.every((connector) => connector.method === 'file')).toBe(true);
  });

  it('cherche sans tenir compte des accents et filtre par catégorie', () => {
    expect(searchConnectors('sante', 'platform').map((connector) => connector.id)).toContain(
      'apple-health',
    );
    expect(searchConnectors('', 'scale').every((connector) => connector.category === 'scale')).toBe(
      true,
    );
    expect(searchConnectors('introuvable', 'all')).toEqual([]);
  });
});
