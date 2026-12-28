import {
  addDays,
  edwardsLoad,
  heartRateZone,
  weekdayIndex,
  zonedTimeToInstant,
} from '@health/analytics';
import type { Activity, ActivitySample, DayKey, Profile, Sport } from '@health/types';
import { createRandom } from './random';

const TITLES: Record<Sport, string[]> = {
  run: ['Footing en endurance', 'Fractionné au parc', 'Sortie au seuil', 'Footing de récupération'],
  trail: ['Trail des crêtes', 'Trail en forêt', 'Boucle du col'],
  ride: ['Sortie vélo vallonnée', 'Boucle de la vallée'],
  hike: ['Randonnée au refuge', 'Randonnée du lac'],
  walk: ['Marche active'],
  swim: ['Natation en bassin'],
  strength: ['Musculation, corps entier', 'Renforcement'],
  ski: ['Ski de randonnée'],
  team: ['Match'],
  other: ['Activité'],
};

/** Vitesse moyenne en m/s et part de la fréquence cardiaque maximale. */
const EFFORT: Partial<Record<Sport, { speed: number; heart: number; climb: number }>> = {
  run: { speed: 3.1, heart: 0.75, climb: 7 },
  trail: { speed: 2.4, heart: 0.77, climb: 38 },
  ride: { speed: 7.2, heart: 0.68, climb: 13 },
  hike: { speed: 1.15, heart: 0.56, climb: 60 },
  swim: { speed: 0.82, heart: 0.67, climb: 0 },
  ski: { speed: 1.1, heart: 0.68, climb: 110 },
};

function planSport(day: DayKey): { sport: Sport; minutes: number } | null {
  const random = createRandom(`plan:${day}`);
  const month = Number(day.slice(5, 7));
  if (random.chance(0.14)) return null;
  switch (weekdayIndex(day)) {
    case 1:
      return { sport: 'run', minutes: random.int(38, 58) };
    case 2:
      return { sport: 'strength', minutes: random.int(40, 60) };
    case 3:
      return random.chance(0.6) ? { sport: 'run', minutes: random.int(40, 65) } : null;
    case 4:
      return random.chance(0.5) ? { sport: 'swim', minutes: random.int(30, 48) } : null;
    case 5:
      if (month === 12 || month <= 3) {
        return random.chance(0.5)
          ? { sport: 'ski', minutes: random.int(120, 210) }
          : { sport: 'trail', minutes: random.int(65, 110) };
      }
      return random.chance(0.45)
        ? { sport: 'ride', minutes: random.int(80, 170) }
        : { sport: 'trail', minutes: random.int(70, 140) };
    case 6:
      return random.chance(0.45) ? { sport: 'hike', minutes: random.int(100, 240) } : null;
    default:
      return null;
  }
}

/** Échantillons reproductibles d'une séance, calculés à la demande. */
export function buildActivitySamples(activity: Activity): ActivitySample[] {
  const effort = EFFORT[activity.sport];
  if (!effort || !activity.distanceMeters || !activity.averageHeartRate) return [];
  const random = createRandom(`samples:${activity.externalId}`);
  const count = 240;
  const isInterval = activity.title.startsWith('Fractionné');
  const phases = [random.next(), random.next(), random.next()].map((value) => value * Math.PI * 2);
  const wave = (t: number, k: number) => Math.sin(t * Math.PI * 2 * k + phases[k % 3]!);
  const raw = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const surge = isInterval && t > 0.2 && t < 0.85 ? (Math.floor(t * 24) % 2 ? 0.22 : -0.14) : 0;
    return { t, speed: 1 + surge + wave(t, 5) * 0.05 + random.normal(0, 0.03) };
  });
  const speedSum = raw.slice(1).reduce((total, item) => total + item.speed, 0);
  const profile = raw.map(
    ({ t }) => Math.sin(Math.PI * t) * (1 + 0.25 * wave(t, 3)) + 0.06 * wave(t, 8),
  );
  let climbed = 0;
  profile.forEach((value, i) => (climbed += Math.max(0, value - (profile[i - 1] ?? value))));
  const scale = climbed ? (activity.elevationGainMeters ?? 0) / climbed : 0;
  const radius = activity.distanceMeters / (2 * Math.PI) / 1.12;
  let covered = 0;
  const samples = raw.map(({ t, speed }, i) => {
    if (i > 0) covered += speed / speedSum;
    const warmUp = 0.8 + 0.2 * (1 - Math.exp(-t * 14));
    const heart = activity.averageHeartRate! * warmUp * (0.99 + (speed - 1) * 0.45 + t * 0.045);
    const angle = covered * Math.PI * 2;
    const distance =
      radius *
      (1 + 0.28 * Math.sin(2 * angle + phases[0]!) + 0.13 * Math.sin(5 * angle + phases[1]!));
    return {
      elapsedSeconds: Math.round(t * activity.durationSeconds),
      distanceMeters: covered * activity.distanceMeters!,
      altitudeMeters: scale ? 420 + profile[i]! * scale : null,
      heartRate: Math.round(Math.min(activity.maxHeartRate ?? 190, heart)),
      speedMps: (activity.distanceMeters! / activity.durationSeconds) * speed,
      x: activity.sport === 'swim' ? 0 : distance * Math.cos(angle),
      y: activity.sport === 'swim' ? 0 : distance * 0.72 * Math.sin(angle),
    };
  });
  return samples;
}

/** Enregistrements bruts, doublons compris : une séance Garmin sur deux est aussi sur Strava. */
export function buildRawActivities(days: DayKey[], today: DayKey, profile: Profile): Activity[] {
  const result: Activity[] = [];
  for (const [index, date] of days.entries()) {
    const plan = planSport(date);
    // Journée en cours : seule une éventuelle séance déjà terminée serait connue.
    if (!plan || date === today) continue;
    const random = createRandom(`activity:${date}`);
    const effort = EFFORT[plan.sport];
    const durationSeconds = plan.minutes * 60 + random.int(0, 59);
    const titles = TITLES[plan.sport];
    const title = titles[random.int(0, titles.length - 1)]!;
    const intensity = /Fractionné|seuil/.test(title) ? 1.1 : /récupération/.test(title) ? 0.92 : 1;
    // Légère progression au fil des mois.
    const fitness = 1 + 0.06 * (index / days.length);
    const speed = effort ? effort.speed * fitness * intensity * random.normal(1, 0.03) : null;
    const distanceMeters = speed ? Math.round(speed * durationSeconds) : null;
    const elevationGainMeters =
      effort && distanceMeters && effort.climb
        ? Math.round((distanceMeters / 1000) * effort.climb * random.between(0.7, 1.3))
        : null;
    const averageHeartRate = Math.round(
      profile.maxHeartRate *
        (effort?.heart ?? 0.58) *
        (0.5 + intensity / 2) *
        random.normal(1, 0.02),
    );
    const base: Activity = {
      id: `demo-${date}`,
      externalId: `garmin-${date}`,
      source: 'garmin',
      duplicateSources: [],
      sport: plan.sport,
      title,
      date,
      startAt: zonedTimeToInstant(
        date,
        weekdayIndex(date) >= 5 ? random.int(530, 620) : random.int(1050, 1140),
        profile.timeZone,
      ),
      durationSeconds,
      distanceMeters,
      elevationGainMeters,
      activeKcal: Math.round(plan.minutes * (averageHeartRate * 0.095 - 4.2)),
      averageHeartRate,
      maxHeartRate: Math.round(
        Math.min(profile.maxHeartRate, averageHeartRate * (1.1 + 0.06 * intensity)),
      ),
      zoneSeconds: null,
      trainingLoad: null,
      vo2Max:
        plan.sport === 'run'
          ? Math.round((47.5 + 3 * (index / days.length) + random.normal(0, 0.4)) * 10) / 10
          : null,
    };
    const zones: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    const samples = buildActivitySamples(base);
    if (samples.length) {
      for (const sample of samples.slice(1)) {
        zones[heartRateZone(sample.heartRate!, profile.maxHeartRate) - 1]! +=
          durationSeconds / (samples.length - 1);
      }
    } else {
      zones[0] = durationSeconds * 0.55;
      zones[1] = durationSeconds * 0.33;
      zones[2] = durationSeconds * 0.12;
    }
    base.zoneSeconds = zones;
    base.trainingLoad = Math.round(edwardsLoad(zones));
    result.push(base);
    if (distanceMeters && random.chance(0.5)) {
      result.push({
        ...base,
        id: `demo-strava-${date}`,
        externalId: `strava-${date}`,
        source: 'strava',
        title: `${title} (Strava)`,
        durationSeconds: durationSeconds - random.int(0, 90),
        distanceMeters: Math.round(distanceMeters * random.between(0.985, 1.015)),
        zoneSeconds: null,
        trainingLoad: null,
        vo2Max: null,
      });
    }
  }
  return result;
}

export const demoRange = (today: DayKey, length: number) =>
  Array.from({ length }, (_, index) => addDays(today, index - length + 1));
