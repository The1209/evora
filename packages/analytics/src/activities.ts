import type { Activity, ActivitySample, SourceId, Sport } from '@health/types';
import { addDays } from './dates';
import { isPresent, sum } from './stats';

/** Bornes basses des zones 1 à 5, en fraction de la fréquence cardiaque maximale. */
export const ZONE_FLOORS = [0.5, 0.6, 0.7, 0.8, 0.9] as const;

/** Zone 1 à 5 ; les valeurs sous 50 % sont rattachées à la zone 1. */
export function heartRateZone(heartRate: number, maxHeartRate: number): 1 | 2 | 3 | 4 | 5 {
  const ratio = heartRate / maxHeartRate;
  const index = ZONE_FLOORS.findLastIndex((floor) => ratio >= floor);
  return (Math.max(0, index) + 1) as 1 | 2 | 3 | 4 | 5;
}

/** Charge d'Edwards : minutes par zone pondérées de 1 à 5. */
export function edwardsLoad(zoneSeconds: readonly number[]): number {
  return sum(zoneSeconds.map((seconds, index) => (seconds / 60) * (index + 1)));
}

export function secondsPerKilometer(
  activity: Pick<Activity, 'distanceMeters' | 'durationSeconds'>,
) {
  return activity.distanceMeters
    ? activity.durationSeconds / (activity.distanceMeters / 1000)
    : null;
}

/** Mêmes familles : un trail peut être étiqueté « course » par une autre plateforme. */
const SPORT_FAMILY: Partial<Record<Sport, string>> = {
  run: 'foot',
  trail: 'foot',
  walk: 'hike',
  hike: 'hike',
};

const family = (sport: Sport) => SPORT_FAMILY[sport] ?? sport;

/** Vaut aussi au sein d'une source : Apple Santé reçoit une même séance de plusieurs applications. */
export function isSameActivity(a: Activity, b: Activity): boolean {
  if (family(a.sport) !== family(b.sport)) return false;
  const [startA, startB] = [Date.parse(a.startAt), Date.parse(b.startAt)];
  const overlap =
    Math.min(startA + a.durationSeconds * 1000, startB + b.durationSeconds * 1000) -
    Math.max(startA, startB);
  if (overlap < 0.8 * Math.min(a.durationSeconds, b.durationSeconds) * 1000) return false;
  if (!a.distanceMeters || !b.distanceMeters) return true;
  return (
    Math.abs(a.distanceMeters - b.distanceMeters) / Math.max(a.distanceMeters, b.distanceMeters) <
    0.1
  );
}

/**
 * Regroupe les enregistrements d'une même séance et garde celui de la source prioritaire. Les valeurs
 * ne sont ni additionnées ni moyennées ; les sources écartées restent tracées.
 */
export function deduplicateActivities(
  activities: readonly Activity[],
  priority: readonly SourceId[],
): Activity[] {
  const rank = (source: SourceId) => {
    const index = priority.indexOf(source);
    return index === -1 ? priority.length : index;
  };
  const kept: Activity[] = [];
  // Comparer aux seuls jours voisins : des années d'historique restent rapides à traiter.
  const byDay = new Map<string, number[]>();
  const ordered = [...activities].sort((a, b) => rank(a.source) - rank(b.source));
  for (const candidate of ordered) {
    const nearby = [-1, 0, 1].flatMap((offset) => byDay.get(addDays(candidate.date, offset)) ?? []);
    const index = nearby.find((item) => isSameActivity(kept[item]!, candidate)) ?? -1;
    const existing = kept[index];
    if (!existing) {
      byDay.set(candidate.date, [...(byDay.get(candidate.date) ?? []), kept.length]);
      kept.push(candidate);
    } else if (
      existing.source !== candidate.source &&
      !existing.duplicateSources.includes(candidate.source)
    ) {
      kept[index] = {
        ...existing,
        duplicateSources: [...existing.duplicateSources, candidate.source],
      };
    }
  }
  return kept.sort((a, b) => b.startAt.localeCompare(a.startAt));
}

export interface ActivityTotals {
  count: number;
  durationSeconds: number;
  distanceMeters: number;
  elevationGainMeters: number;
  activeKcal: number;
}

export function activityTotals(activities: readonly Activity[]): ActivityTotals {
  const total = (pick: (activity: Activity) => number | null) =>
    sum(activities.map(pick).filter(isPresent));
  return {
    count: activities.length,
    durationSeconds: total((a) => a.durationSeconds),
    distanceMeters: total((a) => a.distanceMeters),
    elevationGainMeters: total((a) => a.elevationGainMeters),
    activeKcal: total((a) => a.activeKcal),
  };
}

export interface Split {
  index: number;
  distanceMeters: number;
  durationSeconds: number;
  averageHeartRate: number | null;
  elevationGainMeters: number;
}

/** Découpe une séance en tours de distance fixe, avec interpolation du temps de passage. */
export function computeSplits(samples: readonly ActivitySample[], lapMeters: number): Split[] {
  const splits: Split[] = [];
  let lapStart = samples[0];
  if (!lapStart || lapMeters <= 0) return splits;
  let startTime = lapStart.elapsedSeconds;
  let startDistance = lapStart.distanceMeters;
  let heartRates: number[] = [];
  let gain = 0;
  const close = (time: number, distance: number) => {
    splits.push({
      index: splits.length + 1,
      distanceMeters: distance - startDistance,
      durationSeconds: time - startTime,
      averageHeartRate: heartRates.length ? sum(heartRates) / heartRates.length : null,
      elevationGainMeters: gain,
    });
    startTime = time;
    startDistance = distance;
    heartRates = [];
    gain = 0;
  };
  for (const sample of samples.slice(1)) {
    if (sample.heartRate !== null) heartRates.push(sample.heartRate);
    gain += Math.max(0, (sample.altitudeMeters ?? 0) - (lapStart.altitudeMeters ?? 0));
    while (sample.distanceMeters - startDistance >= lapMeters) {
      const target = startDistance + lapMeters;
      const span = sample.distanceMeters - lapStart.distanceMeters;
      const ratio = span === 0 ? 1 : (target - lapStart.distanceMeters) / span;
      close(
        lapStart.elapsedSeconds + ratio * (sample.elapsedSeconds - lapStart.elapsedSeconds),
        target,
      );
    }
    lapStart = sample;
  }
  if (lapStart.distanceMeters - startDistance > lapMeters * 0.05) {
    close(lapStart.elapsedSeconds, lapStart.distanceMeters);
  }
  return splits;
}
