import type { ActivitySample } from '@health/types';
import { mean } from './stats';

/** Point brut d'un enregistrement sportif. `time` en millisecondes, positions en degrés. */
export interface TrackPoint {
  time: number;
  latitude: number | null;
  longitude: number | null;
  altitudeMeters: number | null;
  heartRate: number | null;
  distanceMeters: number | null;
}

export interface TrackSummary {
  distanceMeters: number | null;
  elevationGainMeters: number | null;
  averageHeartRate: number | null;
  maxHeartRate: number | null;
  /** `[bpm, secondes]`, dont se déduisent les zones pour toute fréquence maximale. */
  heartRateHistogram: [number, number][] | null;
  samples: ActivitySample[];
}

const EARTH_RADIUS = 6_371_000;
const MAX_SAMPLES = 400;
/** Au-delà, l'enregistrement était en pause : le temps n'est attribué à aucune fréquence. */
const MAX_GAP_SECONDS = 30;
/** Variation minimale retenue : en dessous, c'est le bruit de l'altimètre. */
const CLIMB_THRESHOLD = 3;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function haversine(a: TrackPoint, b: TrackPoint): number | null {
  if (a.latitude === null || a.longitude === null || b.latitude === null || b.longitude === null) {
    return null;
  }
  const h =
    Math.sin(radians(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(radians(b.longitude - a.longitude) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function elevationGain(altitudes: number[]): number | null {
  let reference = altitudes[0];
  if (reference === undefined) return null;
  let gain = 0;
  for (const altitude of altitudes) {
    if (Math.abs(altitude - reference) < CLIMB_THRESHOLD) continue;
    gain += Math.max(0, altitude - reference);
    reference = altitude;
  }
  return Math.round(gain);
}

/**
 * Résume un enregistrement. Les positions sont exprimées en mètres depuis le départ : aucune
 * coordonnée réelle, donc aucune adresse, ne quitte cette fonction.
 */
export function summarizeTrack(input: readonly TrackPoint[]): TrackSummary {
  const points = [...input].sort((a, b) => a.time - b.time);
  const first = points[0];
  const histogram = new Map<number, number>();
  const origin = points.find((point) => point.latitude !== null && point.longitude !== null);
  const hasRecordedDistance = points.some((point) => point.distanceMeters !== null);
  let distance = 0;
  let [x, y] = [0, 0];
  let located: TrackPoint | undefined;
  const track = points.map((point, index): ActivitySample => {
    const next = points[index + 1];
    const gap = next ? (next.time - point.time) / 1000 : 0;
    if (point.heartRate !== null && gap > 0 && gap <= MAX_GAP_SECONDS) {
      histogram.set(point.heartRate, (histogram.get(point.heartRate) ?? 0) + gap);
    }
    const step = located ? haversine(located, point) : null;
    if (hasRecordedDistance) distance = Math.max(distance, point.distanceMeters ?? 0);
    else distance += step ?? 0;
    if (origin && point.latitude !== null && point.longitude !== null) {
      located = point;
      y = EARTH_RADIUS * radians(point.latitude - origin.latitude!);
      x =
        EARTH_RADIUS *
        radians(point.longitude - origin.longitude!) *
        Math.cos(radians(origin.latitude!));
    }
    return {
      elapsedSeconds: (point.time - first!.time) / 1000,
      distanceMeters: distance,
      altitudeMeters: point.altitudeMeters,
      heartRate: point.heartRate,
      speedMps: null,
      x: Math.round(x),
      y: Math.round(y),
    };
  });
  const heartRates = points.flatMap((point) => point.heartRate ?? []);
  const step = Math.max(1, Math.ceil(track.length / MAX_SAMPLES));
  const kept = track.filter((_, index) => index % step === 0 || index === track.length - 1);
  const hasDistance = distance > 0;
  return {
    distanceMeters: hasDistance ? distance : null,
    elevationGainMeters: elevationGain(points.flatMap((point) => point.altitudeMeters ?? [])),
    averageHeartRate: heartRates.length ? Math.round(mean(heartRates)!) : null,
    maxHeartRate: heartRates.length ? heartRates.reduce((a, b) => Math.max(a, b)) : null,
    heartRateHistogram: histogram.size
      ? [...histogram].sort(([a], [b]) => a - b).map(([rate, time]) => [rate, Math.round(time)])
      : null,
    // Sans distance, les graphiques selon la distance n'auraient pas de sens.
    samples: hasDistance ? kept.map(withSpeed) : [],
  };
}

function withSpeed(sample: ActivitySample, index: number, samples: ActivitySample[]) {
  const previous = samples[index - 1];
  const elapsed = previous ? sample.elapsedSeconds - previous.elapsedSeconds : 0;
  return {
    ...sample,
    distanceMeters: Math.round(sample.distanceMeters),
    speedMps: elapsed > 0 ? (sample.distanceMeters - previous!.distanceMeters) / elapsed : null,
  };
}
