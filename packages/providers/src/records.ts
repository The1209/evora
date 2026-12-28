import { addDays } from '@health/analytics';
import { readHealthFiles, type Collector } from '@health/imports';
import type { SleepNight, SleepStage, SourceId } from '@health/types';
import type { ActivityDetail } from './provider';

export const NO_MINUTES: Record<SleepStage, number> = {
  deep: 0,
  light: 0,
  rem: 0,
  asleep: 0,
  awake: 0,
};

/** Garde le sommeil principal : la plus longue période terminée ce jour-là. */
export function addNight(
  collector: Collector,
  source: SourceId,
  night: Pick<SleepNight, 'date' | 'startAt' | 'endAt'> & Partial<Omit<SleepNight, 'source'>>,
) {
  const length = (item: { startAt: string; endAt: string }) =>
    Date.parse(item.endAt) - Date.parse(item.startAt);
  const existing = collector.sources.get(source)?.get(`night:${night.date}`);
  if (existing?.kind === 'night' && length(existing.data) >= length(night)) return;
  collector.add(source, {
    kind: 'night',
    key: night.date,
    data: {
      sourceScore: null,
      minutes: NO_MINUTES,
      awakenings: null,
      segments: [],
      averageHeartRate: null,
      respirationRate: null,
      oxygenSaturation: null,
      napMinutes: null,
      ...night,
    },
  });
}

/** Jour local d'un instant, d'après le décalage fourni par le service. */
export const localDay = (instant: string, offsetSeconds: number) =>
  new Date(Date.parse(instant) + offsetSeconds * 1000).toISOString().slice(0, 10);

/** `+02:00`, `-0530` ou `Z`, en secondes. */
export function parseOffset(value: unknown): number {
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(typeof value === 'string' ? value : '');
  if (!match) return 0;
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 3600 + Number(match[3]) * 60);
}

/** Durée ISO 8601 : `PT2H44M30S`, en secondes. */
export function parseDuration(value: unknown): number | null {
  const match = /^PT(?:([\d.]+)H)?(?:([\d.]+)M)?(?:([\d.]+)S)?$/.exec(String(value ?? ''));
  if (!match) return null;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

/** Tracé et fréquences cardiaques d'un fichier d'origine : FIT seul ou archive ZIP. */
export async function readActivityFile(bytes: Uint8Array): Promise<ActivityDetail | null> {
  const isArchive = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const file = new File([new Uint8Array(bytes)], isArchive ? 'seance.zip' : 'seance.fit');
  const { sources } = await readHealthFiles([file], { timeZone: 'UTC' });
  const records = sources.flatMap((source) => source.records);
  const activities = records.filter((record) => record.kind === 'activity');
  // Un fichier multisport mêle plusieurs séances : aucun tracé unique ne lui correspond.
  if (activities.length !== 1) return null;
  const samples = records.find((record) => record.kind === 'samples');
  return {
    samples: samples?.kind === 'samples' ? samples.data : [],
    heartRateHistogram: activities[0]!.data.heartRateHistogram,
  };
}

/** Lendemain, pour les services dont la borne de fin est exclue. */
export const dayAfter = (day: string) => addDays(day, 1);
