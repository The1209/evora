import type { HealthRecord, SourceId } from '@health/types';
import { gzipSync, strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  APPLE_XML,
  buildFit,
  buildGpx,
  GARMIN_DAYS,
  GARMIN_SLEEP,
  GARMIN_STATUS,
  RENPHO_CSV,
  TCX,
} from './fixtures';
import { readHealthFiles } from './index';
import { createXmlScanner, readAttributes } from './xml';

type Content = string | Uint8Array<ArrayBuffer>;

async function read(files: Record<string, Content>) {
  const outcome = await readHealthFiles(
    Object.entries(files).map(([name, content]) => new File([content], name)),
    { timeZone: 'Europe/Paris' },
  );
  const find = <K extends HealthRecord['kind']>(source: SourceId, kind: K) =>
    (outcome.sources.find((item) => item.source === source)?.records ?? [])
      .filter((record): record is Extract<HealthRecord, { kind: K }> => record.kind === kind)
      .map((record) => record.data as Extract<HealthRecord, { kind: K }>['data']);
  return { ...outcome, find };
}
const zip = (files: Record<string, Content>) =>
  new Uint8Array(
    zipSync(
      Object.fromEntries(
        Object.entries(files).map(([name, content]) => [
          name,
          typeof content === 'string' ? strToU8(content) : content,
        ]),
      ),
    ),
  );

describe('lecture XML par morceaux', () => {
  it('donne les mêmes balises quel que soit le découpage', () => {
    const xml = '<a x="1 > 0 &amp; é"><!-- <b/> --><n:c y=\'"\'/>été</a>';
    const scanBy = (size: number) => {
      const tags: string[] = [];
      const scan = createXmlScanner((tag) =>
        tags.push(`${tag.isClosing}|${tag.name}|${tag.text}|${readAttributes(tag.source).x}`),
      );
      const bytes = strToU8(xml);
      for (let index = 0; index < bytes.length; index += size) {
        scan(bytes.slice(index, index + size), false);
      }
      scan(new Uint8Array(), true);
      return tags;
    };
    expect(scanBy(1000)).toEqual([
      'false|a||1 > 0 & é',
      'false|c||undefined',
      'true|a|été|undefined',
    ]);
    for (const size of [1, 3, 7]) expect(scanBy(size)).toEqual(scanBy(1000));
  });
});

describe('Apple Santé', () => {
  it('lit l’archive entière, sans additionner les appareils', async () => {
    const { find, unreadable } = await read({
      'export.zip': zip({
        'apple_health_export/exportation.xml': APPLE_XML,
        'apple_health_export/export_cda.xml': '<ClinicalDocument/>',
        'apple_health_export/workout-routes/route.gpx': buildGpx('Apple Health Export'),
      }),
    });
    expect(unreadable).toEqual([]);
    expect(find('file', 'activity')).toEqual([]);
    expect(find('apple-health', 'daily')).toEqual([
      expect.objectContaining({
        date: '2024-05-01',
        steps: 6500,
        activeKcal: 100,
        restingKcal: null,
        restingHeartRate: 52,
        hrvMs: 45,
        stress: null,
      }),
    ]);
    expect(find('apple-health', 'body')).toEqual([
      expect.objectContaining({ weightKg: 75.4, bodyFatPercent: 18.2, muscleMassKg: null }),
    ]);
    expect(find('apple-health', 'activity')).toEqual([
      expect.objectContaining({
        sport: 'run',
        startAt: '2024-05-01T16:00:10.000Z',
        durationSeconds: 1800,
        distanceMeters: 5020,
        elevationGainMeters: 32,
        activeKcal: 350,
        averageHeartRate: 145,
        maxHeartRate: 163,
      }),
    ]);
  });

  it('lit les apports d’une seule application, sans doubler les aliments groupés', async () => {
    const { find } = await read({ 'export.xml': APPLE_XML });
    expect(find('apple-health', 'nutrition')).toEqual([
      {
        date: '2024-05-01',
        app: 'Virtuafood',
        kcal: 1200,
        protein: 75,
        carbs: 60,
        fat: 12,
        // Jamais écrits par l'application : absents, et non nuls.
        fiber: null,
        sugar: null,
      },
    ]);
  });

  it('additionne les aliments notés séparément dans Yazio, fibres et sucres compris', async () => {
    const food = (type: string, value: number, unit: string, time: string) =>
      `<Record type="HKQuantityTypeIdentifierDietary${type}" sourceName="Yazio" unit="${unit}" startDate="2024-05-01 ${time} +0200" endDate="2024-05-01 ${time} +0200" value="${value}"/>`;
    const { find } = await read({
      'export.xml': `<HealthData>${[
        food('EnergyConsumed', 250, 'kcal', '08:00:00'),
        food('EnergyConsumed', 90, 'kcal', '08:00:00'),
        food('Fiber', 4.2, 'g', '08:00:00'),
        food('Sugar', 11, 'g', '08:00:00'),
      ].join('')}</HealthData>`,
    });
    expect(find('apple-health', 'nutrition')).toEqual([
      expect.objectContaining({ app: 'Yazio', kcal: 340, protein: null, fiber: 4.2, sugar: 11 }),
    ]);
  });

  it('garde un seul appareil par nuit, sans compter deux fois une minute', async () => {
    const { find } = await read({ 'export.xml': APPLE_XML });
    expect(find('apple-health', 'night')).toEqual([
      expect.objectContaining({
        date: '2024-05-01',
        startAt: '2024-04-30T21:00:00.000Z',
        endAt: '2024-05-01T03:00:00.000Z',
        // Le profond commence à 1 h 30 mais le léger court jusqu'à 2 h.
        minutes: { light: 180, deep: 60, rem: 110, awake: 10, asleep: 0 },
        awakenings: 1,
        napMinutes: 25,
      }),
    ]);
  });
});

describe('Garmin', () => {
  it('lit l’archive de compte et ses archives imbriquées', async () => {
    const { find, unreadable } = await read({
      'garmin.zip': zip({
        'DI_CONNECT/DI-Connect-Wellness/2024_sleepData.json': JSON.stringify(GARMIN_SLEEP),
        'DI_CONNECT/DI-Connect-Aggregator/UDSFile_2024.json': JSON.stringify(GARMIN_DAYS),
        'DI_CONNECT/DI-Connect-Wellness/1_healthStatusData.json': JSON.stringify(GARMIN_STATUS),
        'DI_CONNECT/DI-Connect-User/user_profile.json': '{"email":"x"}',
        'DI_CONNECT/tableau.csv': 'a,b',
        'DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_0-_Part1.zip': zip({
          'a_1.fit': buildFit(),
          'a_2.fit': buildFit({ type: 32 }),
          'a_3.fit': new Uint8Array([1, 2, 3]),
        }),
      }),
    });
    expect(unreadable).toEqual(['a_3.fit']);
    expect(find('garmin', 'daily')).toEqual([
      {
        date: '2024-05-01',
        steps: 9100,
        activeKcal: 640,
        restingKcal: 1850,
        restingHeartRate: 51,
        hrvMs: 61,
        stress: 28,
        bodyBatteryMax: 88,
        bodyBatteryMin: 21,
      },
    ]);
    expect(find('garmin', 'night')).toEqual([
      expect.objectContaining({
        startAt: '2024-04-30T21:05:00.000Z',
        sourceScore: 81,
        minutes: { deep: 90, light: 240, rem: 100, awake: 15, asleep: 0 },
        oxygenSaturation: null,
      }),
    ]);
    expect(find('garmin', 'activity')).toHaveLength(1);
  });

  it('lit une séance FIT, sans conserver de position réelle', async () => {
    const { find } = await read({ 'seance.fit': buildFit() });
    const [activity] = find('garmin', 'activity');
    expect(activity).toMatchObject({
      sport: 'run',
      title: 'Course à pied',
      date: '2024-05-01',
      startAt: '2024-05-01T16:00:00.000Z',
      durationSeconds: 1800,
      distanceMeters: 5040,
      activeKcal: 400,
      averageHeartRate: 145,
      maxHeartRate: 162,
      heartRateHistogram: [
        [130, 900],
        [160, 900],
      ],
    });
    const [samples] = find('garmin', 'samples');
    expect(samples!.length).toBeLessThanOrEqual(401);
    expect(samples![0]).toMatchObject({ x: 0, y: 0, distanceMeters: 0, heartRate: 130 });
    expect(samples!.at(-1)!.y).toBeGreaterThan(4900);
    expect(JSON.stringify(samples)).not.toContain('"latitude"');
  });
});

describe('Strava', () => {
  it('lit les séances compressées de l’archive, sans la photo ni le tableau', async () => {
    const { find, unreadable } = await read({
      'export_123.zip': zip({
        'activities.csv': 'Activity ID,Activity Date',
        'media/photo.jpg': 'x',
        'activities/1.fit.gz': new Uint8Array(gzipSync(buildFit())),
        'activities/2.gpx.gz': new Uint8Array(gzipSync(strToU8(buildGpx('StravaGPX')))),
      }),
    });
    expect(unreadable).toEqual([]);
    expect(find('garmin', 'activity')).toHaveLength(1);
    expect(find('strava', 'activity')).toHaveLength(1);
  });
});

describe('GPX et TCX', () => {
  it('calcule distance et dénivelé d’un GPX', async () => {
    const { find } = await read({ 'sortie.gpx': buildGpx() });
    const [activity] = find('garmin', 'activity');
    expect(activity).toMatchObject({
      sport: 'trail',
      title: 'Sortie & côte',
      durationSeconds: 1180,
      activeKcal: null,
      averageHeartRate: 140 + 1,
    });
    expect(activity!.distanceMeters).toBeCloseTo(3280, -1);
    expect(activity!.elevationGainMeters).toBeGreaterThan(55);
  });

  it('reprend les totaux d’un TCX, sans confondre tour et point', async () => {
    const { find } = await read({ 'velo.tcx': TCX });
    expect(find('file', 'activity')).toEqual([
      expect.objectContaining({
        sport: 'ride',
        durationSeconds: 110,
        distanceMeters: 1000,
        activeKcal: 40,
        averageHeartRate: 130,
        elevationGainMeters: null,
      }),
    ]);
  });
});

describe('balance', () => {
  it('lit l’export RENPHO et laisse absent ce qui n’est pas mesuré', async () => {
    const { find } = await read({ 'RENPHO-Alex.csv': RENPHO_CSV });
    expect(find('renpho', 'body')).toEqual([
      {
        date: '2024-05-01',
        measuredAt: '2024-05-01T05:10:00.000Z',
        weightKg: 75.4,
        bodyFatPercent: 18.2,
        muscleMassKg: 58.6,
        waterPercent: 59.1,
        boneMassKg: 3.1,
        visceralFat: 7,
      },
      expect.objectContaining({ weightKg: 75.1, bodyFatPercent: null, visceralFat: null }),
    ]);
  });

  it('accepte français, virgules décimales, livres et dates locales', async () => {
    const french = 'Date;Heure;Poids (kg);Masse grasse (%)\n03/04/2024;07:10;75,4;18,2\n';
    const pounds = 'Date,Time,Weight(lb)\n"04/15/2024","7:10 PM",166.2\n';
    const [a, b] = [await read({ 'p.csv': french }), await read({ 'p.csv': pounds })];
    expect(a.find('file', 'body')[0]).toMatchObject({
      date: '2024-04-03',
      weightKg: 75.4,
      bodyFatPercent: 18.2,
    });
    expect(b.find('file', 'body')[0]).toMatchObject({
      date: '2024-04-15',
      measuredAt: '2024-04-15T17:10:00.000Z',
      weightKg: 75.39,
    });
  });
});

describe('fichiers inattendus', () => {
  it('signale chaque fichier illisible et lit quand même les autres', async () => {
    const { unreadable, find } = await read({
      'notes.docx': 'x',
      'autre.xml': '<racine/>',
      'faux.zip': 'pas une archive',
      'vide.csv': 'a,b\n1,2',
      'casse.json': '{',
      'RENPHO.csv': RENPHO_CSV,
    });
    expect(unreadable).toEqual(['notes.docx', 'autre.xml', 'faux.zip', 'vide.csv', 'casse.json']);
    expect(find('renpho', 'body')).toHaveLength(2);
  });
});
