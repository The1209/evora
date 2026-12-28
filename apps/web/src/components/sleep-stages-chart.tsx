'use client';

import type { SleepNight } from '@health/types';
import { TimeChart, type ChartRow } from '@health/ui';
import { useHealth } from '@/data/provider';
import { formatDay, formatNumber } from '@/lib/format';
import { STAGES } from '@/lib/sleep';

/** Durée de chaque phase, nuit par nuit. */
export function SleepStagesChart({ nights, height }: { nights: SleepNight[]; height?: number }) {
  const { format } = useHealth();
  const rows: ChartRow[] = nights.map((item) => ({
    label: formatDay.long(item.date),
    tick: formatDay.short(item.date),
    values: {
      deep: item.minutes.deep / 60,
      light: item.minutes.light / 60,
      rem: item.minutes.rem / 60,
      asleep: item.minutes.asleep / 60,
    },
  }));
  return (
    <TimeChart
      description="Durée des phases de sommeil des dernières nuits mesurées de la période"
      rows={rows}
      series={(['deep', 'light', 'rem', 'asleep'] as const)
        .filter((stage) => stage !== 'asleep' || nights.some((item) => item.minutes.asleep > 0))
        .map((stage) => ({
          key: stage,
          label: STAGES[stage].label,
          color: STAGES[stage].color,
          type: 'stacked-bar' as const,
        }))}
      format={(value) => format.text('hours', value)}
      formatTick={(value) => `${formatNumber(value)} h`}
      tickUnit="hours"
      height={height}
    />
  );
}
