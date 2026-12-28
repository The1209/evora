import { describe, expect, it } from 'vitest';
import { CONNECTORS, searchConnectors } from './index';

describe('catalogue de connecteurs', () => {
  it('a des identifiants uniques', () => {
    expect(new Set(CONNECTORS.map((connector) => connector.id)).size).toBe(CONNECTORS.length);
  });

  it("n'annonce aucun connecteur disponible tant qu'aucun n'est développé", () => {
    expect(CONNECTORS.filter((connector) => connector.availability === 'available')).toEqual([]);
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
