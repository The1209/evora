import { dayKeyInTimeZone, summarizeTrack } from '@health/analytics';
import type { SourceId, Sport } from '@health/types';
import FitParser, { type ParsedFit } from 'fit-file-parser';
import type { Collector } from './collector';
import { sportFromLabel } from './track-files';

const ACTIVITY_FILE = 4;

/**
 * Lit le type du fichier dans son premier message. Une archive Garmin contient des milliers de
 * fichiers FIT de suivi quotidien : ne décoder que les séances évite plusieurs minutes d'attente.
 */
export function isActivityFit(bytes: Uint8Array): boolean {
  const headerSize = bytes[0] ?? 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < headerSize + 6 || !(bytes[headerSize]! & 0x40)) return true;
  const isBigEndian = bytes[headerSize + 2] === 1;
  if (view.getUint16(headerSize + 3, !isBigEndian) !== 0) return true;
  const fieldCount = bytes[headerSize + 5]!;
  let offset = headerSize + 6 + fieldCount * 3 + 1;
  for (let index = 0; index < fieldCount; index += 1) {
    const field = headerSize + 6 + index * 3;
    if (bytes[field] === 0) return bytes[offset] === ACTIVITY_FILE;
    offset += bytes[field + 1] ?? 0;
  }
  return true;
}

function sportOf(sport: unknown, subSport: unknown): Sport {
  if (subSport === 'strength_training') return 'strength';
  return sportFromLabel(`${subSport === 'trail' ? 'trail' : ''} ${String(sport ?? '')}`);
}

export function readFit(bytes: Uint8Array, collector: Collector, timeZone: string) {
  if (!isActivityFit(bytes)) return;
  let fit: ParsedFit | undefined;
  let failure: string | undefined;
  new FitParser({ force: true }).parse(new Uint8Array(bytes).buffer, (error, data) => {
    failure = error;
    fit = data;
  });
  if (!fit?.sessions?.length) throw new Error(failure ?? 'Aucune séance');
  const manufacturer = String(fit.file_ids?.[0]?.manufacturer ?? '');
  const source: SourceId =
    manufacturer === 'garmin' ? 'garmin' : manufacturer === 'strava' ? 'strava' : 'file';
  for (const session of fit.sessions) {
    if (!session.start_time) continue;
    const start = new Date(session.start_time).getTime();
    const seconds = session.total_timer_time ?? session.total_elapsed_time;
    if (!Number.isFinite(start) || !seconds) continue;
    const end = start + (session.total_elapsed_time ?? seconds) * 1000;
    const track = summarizeTrack(
      (fit.records ?? []).flatMap((record) => {
        const time = record.timestamp ? new Date(record.timestamp).getTime() : NaN;
        if (!(time >= start && time <= end + 1000)) return [];
        return {
          time,
          latitude: record.position_lat ?? null,
          longitude: record.position_long ?? null,
          altitudeMeters: record.enhanced_altitude ?? record.altitude ?? null,
          heartRate: record.heart_rate || null,
          distanceMeters: record.distance ?? null,
        };
      }),
    );
    const sport = sportOf(session.sport, session.sub_sport);
    collector.addActivity(
      source,
      {
        sport,
        date: dayKeyInTimeZone(new Date(start), timeZone),
        startAt: new Date(start).toISOString(),
        durationSeconds: Math.round(seconds),
        distanceMeters: session.total_distance || track.distanceMeters,
        elevationGainMeters: session.total_ascent ?? track.elevationGainMeters,
        // Garmin compte le métabolisme de repos dans le total de la séance.
        activeKcal:
          session.total_calories === undefined
            ? null
            : session.total_calories - (session.metabolic_calories ?? 0),
        averageHeartRate: session.avg_heart_rate ?? track.averageHeartRate,
        maxHeartRate: session.max_heart_rate ?? track.maxHeartRate,
        vo2Max: null,
        heartRateHistogram: track.heartRateHistogram,
      },
      track,
    );
  }
}
