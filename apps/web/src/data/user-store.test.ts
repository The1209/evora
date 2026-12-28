import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { batches } from './repository';
import { INITIAL_STATE, userStore, type UserState } from './user-store';

/** API réduite à la règle utile : une révision périmée est refusée, avec la version à jour. */
function fakeApi() {
  const server = { revision: 0, data: null as unknown, isDown: false };
  vi.stubGlobal('fetch', async (_: string, init: { body: string }) => {
    if (server.isDown) throw new TypeError('réseau');
    const { revision, data } = JSON.parse(init.body);
    if (revision !== server.revision) {
      const state = { revision: server.revision, data: server.data };
      return new Response(JSON.stringify({ code: 'conflict', state }), { status: 409 });
    }
    server.revision += 1;
    server.data = data;
    return new Response(JSON.stringify({ revision: server.revision }));
  });
  return server;
}
const addWater = (id: string) => (current: UserState) => ({
  ...current,
  entries: {
    ...current.entries,
    water: [...current.entries.water, { id, date: '2026-12-28', ml: 250 }],
  },
});
const waterOf = (state: unknown) => (state as UserState).entries.water.map((drink) => drink.id);

let local: Map<string, string>;
beforeEach(() => {
  vi.useFakeTimers();
  local = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => local.get(key) ?? null,
    removeItem: (key: string) => local.delete(key),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('userStore', () => {
  it('garde les saisies de deux appareils ouverts en même temps', async () => {
    const server = fakeApi();
    userStore.open('a', { revision: 0, data: null });
    server.revision = 3;
    server.data = addWater('autre-appareil')(INITIAL_STATE);
    userStore.update(addWater('ici'));
    await vi.runAllTimersAsync();
    expect(waterOf(server.data)).toEqual(['autre-appareil', 'ici']);
    expect(waterOf(userStore.getSnapshot())).toEqual(['autre-appareil', 'ici']);
    expect(userStore.hasUnsavedChanges()).toBe(false);
  });

  it('signale une panne puis enregistre dès le retour du service', async () => {
    const server = fakeApi();
    server.isDown = true;
    userStore.open('a', { revision: 0, data: null });
    userStore.update(addWater('un'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(userStore.hasSaveFailed()).toBe(true);
    expect(waterOf(userStore.getSnapshot())).toEqual(['un']);
    server.isDown = false;
    await vi.runAllTimersAsync();
    expect(userStore.hasSaveFailed()).toBe(false);
    expect(waterOf(server.data)).toEqual(['un']);
  });

  it('transfère les saisies du navigateur, effacées une fois enregistrées', async () => {
    const server = fakeApi();
    server.isDown = true;
    const key = 'health-platform:v1:a';
    local.set(key, JSON.stringify(addWater('ancienne')(INITIAL_STATE)));
    userStore.open('a', { revision: 0, data: null });
    await vi.advanceTimersByTimeAsync(1000);
    expect(local.has(key)).toBe(true);
    server.isDown = false;
    await vi.runAllTimersAsync();
    expect(waterOf(server.data)).toEqual(['ancienne']);
    expect(local.has(key)).toBe(false);
  });
});

describe('envoi par lots', () => {
  it('ne perd aucune mesure et reste sous la limite de taille', () => {
    const records = Array.from({ length: 2500 }, (_, index) => ({
      kind: 'samples' as const,
      key: String(index),
      data: Array.from({ length: index % 50 === 0 ? 400 : 1 }, () => ({
        elapsedSeconds: 1,
        distanceMeters: 1,
        altitudeMeters: null,
        heartRate: null,
        speedMps: null,
        x: 0,
        y: 0,
      })),
    }));
    const sent = [...batches(records)];
    expect(sent.flat()).toEqual(records);
    expect(sent.every((batch) => batch.length <= 1000)).toBe(true);
    expect(sent.every((batch) => JSON.stringify(batch).length < 1_600_000)).toBe(true);
  });
});
