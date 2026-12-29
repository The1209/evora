import { describe, expect, it } from 'vitest';
import { PROVIDERS } from '@health/providers';
import { CONNECTIONS, CONNECTORS, searchConnectors } from './index';

describe('catalogue de connecteurs', () => {
  it('a des identifiants uniques', () => {
    expect(new Set(CONNECTORS.map((connector) => connector.id)).size).toBe(CONNECTORS.length);
  });

  it('réserve « disponible » à ce qui est développé, chacun avec son mode d’emploi', () => {
    for (const { id, availability, guide, connection } of CONNECTORS) {
      expect(!!guide?.length || !!connection?.steps.length, id).toBe(availability === 'available');
    }
    const withGuide = CONNECTORS.filter((connector) => connector.guide);
    expect(withGuide.map((connector) => connector.id).sort()).toEqual([
      'apple-health',
      'apple-watch',
      'cronometer',
      'garmin',
      'lifesum',
      'myfitnesspal',
      'open-food-facts',
      'renpho',
      'sport-files',
      'strava',
      'table-files',
      'virtuafood',
      'yazio',
    ]);
  });

  it('propose exactement les connexions développées, avec les bons identifiants', () => {
    expect(CONNECTIONS.map(({ source }) => source).sort()).toEqual(Object.keys(PROVIDERS).sort());
    for (const { source, kind, createUrl, unofficialWarning } of CONNECTIONS) {
      expect(PROVIDERS[source].auth.kind).toBe(kind);
      // Un accès par mot de passe n'est jamais officiel : l'écran doit le dire.
      expect(!!unofficialWarning).toBe(kind === 'password');
      if (kind !== 'password') expect(createUrl).toMatch(/^https:/);
    }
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
