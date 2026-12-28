import { describe, expect, it } from 'vitest';
import { call, PASSWORD, prisma, register, request } from './server.js';

const weighing = (weightKg: number, date = '2026-12-28') => ({
  kind: 'body',
  key: `${date}T06:00`,
  data: {
    date,
    measuredAt: `${date}T06:00:00Z`,
    weightKg,
    bodyFatPercent: null,
    muscleMassKg: null,
    waterPercent: null,
    boneMassKg: null,
    visceralFat: null,
  },
});
const samples = {
  kind: 'samples',
  key: 'seance-1',
  data: [
    {
      elapsedSeconds: 0,
      distanceMeters: 0,
      altitudeMeters: -2,
      heartRate: null,
      speedMps: null,
      x: 0,
      y: 0,
    },
  ],
};
const read = async (cookie: string) => (await request('GET', 'data', undefined, cookie)).body;

describe('mesures', () => {
  it('enregistre les apports d’une journée, nutriments absents compris', async () => {
    const { cookie } = await register();
    const data = {
      date: '2026-12-20',
      app: 'Virtuafood',
      kcal: 1200,
      protein: 75,
      carbs: null,
      fat: 12,
      fiber: null,
      sugar: null,
    };
    const send = (value: object) =>
      request(
        'POST',
        'data/records',
        {
          source: 'apple-health',
          records: [{ kind: 'nutrition', key: data.date, data: { ...data, ...value } }],
        },
        cookie,
      );
    expect((await send({})).status).toBeLessThan(300);
    expect((await send({ kcal: null })).status).toBe(400);
    const { body } = await request('GET', 'data', undefined, cookie);
    expect(body.records).toEqual([expect.objectContaining({ kind: 'nutrition', data })]);
  });

  it('réimporter met à jour sans doublon, et les tracés se lisent à part', async () => {
    const { cookie } = await register();
    const send = (records: unknown[]) =>
      request('POST', 'data/records', { source: 'renpho', records }, cookie);
    expect((await send([weighing(76), weighing(75), samples])).status).toBe(204);
    expect((await send([weighing(74.5)])).status).toBe(204);
    const { records } = await read(cookie);
    expect(records).toEqual([{ source: 'renpho', ...weighing(74.5) }]);
    const trace = await request('GET', 'data/samples/renpho/seance-1', undefined, cookie);
    expect(trace.body).toEqual(samples.data);
  });

  it('un import moins complet n’efface pas une valeur connue', async () => {
    const { cookie } = await register();
    const complete = weighing(76);
    const detailed = { ...complete, data: { ...complete.data, bodyFatPercent: 18 } };
    for (const record of [detailed, weighing(75.8)]) {
      await request('POST', 'data/records', { source: 'renpho', records: [record] }, cookie);
    }
    expect((await read(cookie)).records[0].data).toMatchObject({
      weightKg: 75.8,
      bodyFatPercent: 18,
      waterPercent: null,
    });
  });

  it('refuse une mesure mal formée, sans rien écrire', async () => {
    const { cookie } = await register();
    for (const records of [
      [weighing(76), weighing(-3)],
      [{ ...weighing(76), key: "x'; DROP" }],
      [{ kind: 'inconnu', key: 'a', data: {} }],
    ]) {
      const response = await request('POST', 'data/records', { source: 'renpho', records }, cookie);
      expect(response.status).toBe(400);
    }
    expect(await prisma.healthRecord.count()).toBe(0);
  });

  it('isole les comptes, en lecture comme en suppression', async () => {
    const { cookie: alex } = await register();
    const { cookie: sacha } = await register('sacha@example.test');
    const body = { source: 'renpho', records: [weighing(76), samples] };
    await request('POST', 'data/records', body, alex);
    await request('POST', 'data/imports', { source: 'renpho', fileName: 'a.csv' }, alex);
    await request('PUT', 'data/state', { revision: 0, data: { secret: 1 } }, alex);
    expect(await read(sacha)).toEqual({
      records: [],
      imports: [],
      syncs: [],
      state: { revision: 0, data: null },
    });
    const trace = await request('GET', 'data/samples/renpho/seance-1', undefined, sacha);
    expect(trace.body).toEqual([]);
    await request('POST', 'data/delete-source', { source: 'renpho' }, sacha);
    expect((await read(alex)).records).toHaveLength(1);
    await request('POST', 'data/delete-source', { source: 'renpho' }, alex);
    expect(await read(alex)).toMatchObject({ records: [], imports: [], state: { revision: 1 } });
  });

  it('exige une session, et supprimer le compte efface tout', async () => {
    for (const [method, path] of [
      ['GET', 'data'],
      ['GET', 'data/samples/renpho/seance-1'],
    ] as const) {
      expect((await request(method, path)).status).toBe(401);
    }
    const { cookie } = await register();
    await request('POST', 'data/records', { source: 'renpho', records: [weighing(76)] }, cookie);
    await request('PUT', 'data/state', { revision: 0, data: {} }, cookie);
    await call('delete-account', { password: PASSWORD }, cookie);
    expect(await prisma.healthRecord.count()).toBe(0);
    expect(await prisma.userState.count()).toBe(0);
  });
});

describe('saisies', () => {
  it('un appareil en retard ne peut pas écraser les saisies d’un autre', async () => {
    const { cookie } = await register();
    const save = (revision: number, data: object) =>
      request('PUT', 'data/state', { revision, data }, cookie);
    expect((await save(0, { a: 1 })).body).toEqual({ revision: 1 });
    expect((await save(1, { a: 2 })).body).toEqual({ revision: 2 });
    for (const stale of [0, 1]) {
      const refused = await save(stale, { a: 3 });
      expect(refused.status).toBe(409);
      expect(refused.body.state).toEqual({ revision: 2, data: { a: 2 } });
    }
  });
});
