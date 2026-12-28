import type { SleepNight, SleepSegment, SleepStage } from '@health/types';
import { createRandom } from './random';

/** Phases successives fictives, dont les totaux correspondent exactement au résumé de la nuit. */
export function buildSleepSegments(night: Omit<SleepNight, 'segments'>): SleepSegment[] {
  const random = createRandom(`stages:${night.date}`);
  const cycles = Math.max(
    3,
    Math.round((night.minutes.deep + night.minutes.light + night.minutes.rem) / 95),
  );
  // Le sommeil profond domine en début de nuit, le paradoxal en fin de nuit.
  const weights: Record<SleepStage, number[]> = {
    deep: [],
    light: [],
    rem: [],
    asleep: [],
    awake: [],
  };
  for (let i = 0; i < cycles; i += 1) {
    weights.deep.push((cycles - i) ** 1.6);
    weights.rem.push((i + 1) ** 1.2);
    weights.light.push(random.between(0.8, 1.2));
    // Un segment d'éveil par réveil annoncé, réparti sur les derniers cycles.
    weights.awake.push(i >= cycles - (night.awakenings ?? 0) ? random.between(0.4, 1) : 0);
  }
  const split = (stage: SleepStage) => {
    const total = weights[stage].reduce((a, b) => a + b, 0);
    let cumulative = 0;
    let previous = 0;
    return weights[stage].map((weight) => {
      cumulative += weight;
      const edge = Math.round((cumulative / total) * night.minutes[stage]);
      const duration = edge - previous;
      previous = edge;
      return duration;
    });
  };
  const parts = {
    deep: split('deep'),
    light: split('light'),
    rem: split('rem'),
    awake: split('awake'),
  };
  const segments: SleepSegment[] = [];
  let cursor = 0;
  const push = (stage: SleepStage, durationMinutes: number) => {
    if (durationMinutes <= 0) return;
    segments.push({ stage, startMinute: cursor, durationMinutes });
    cursor += durationMinutes;
  };
  for (let i = 0; i < cycles; i += 1) {
    const light = parts.light[i]!;
    const first = Math.round(light * 0.45);
    push('light', first);
    push('deep', parts.deep[i]!);
    push('light', light - first);
    push('rem', parts.rem[i]!);
    push('awake', parts.awake[i]!);
  }
  return segments;
}
