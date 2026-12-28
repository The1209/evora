import type { SleepNight, SleepStage } from '@health/types';
import { SERIES_COLORS, type Segment } from '@health/ui';
import { formatMinutes } from './format';

export const STAGES: Record<SleepStage, { label: string; color: string; level: number }> = {
  awake: { label: 'Éveil', color: '#c97f1e', level: 0 },
  rem: { label: 'Paradoxal', color: '#6fa084', level: 1 },
  light: { label: 'Léger', color: '#a8c3a5', level: 2 },
  asleep: { label: 'Endormi', color: SERIES_COLORS[2], level: 2 },
  deep: { label: 'Profond', color: '#12392d', level: 3 },
};

export function sleepSegments(night: SleepNight): Segment[] {
  return (['deep', 'light', 'rem', 'asleep', 'awake'] as const)
    .filter((stage) => night.minutes[stage] > 0)
    .map((stage) => ({
      key: stage,
      label: STAGES[stage].label,
      value: night.minutes[stage],
      display: formatMinutes(night.minutes[stage]),
      color: STAGES[stage].color,
    }));
}
