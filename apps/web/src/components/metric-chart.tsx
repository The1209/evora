'use client';

import {
  aggregate,
  comparePeriods,
  inRange,
  movingAverage,
  type Aggregation,
} from '@health/analytics';
import type { DayKey, MetricId } from '@health/types';
import {
  Card,
  CardHeader,
  Metric,
  SERIES_COLORS,
  TimeChart,
  type ChartRow,
  type TimeSeries,
} from '@health/ui';
import type { ReactNode } from 'react';
import { useHealth } from '@/data/provider';
import { comparableSeries, METRICS, metricSource } from '@/features/metrics';
import { formatDay, tickUnit } from '@/lib/format';
import { aggregationFor } from './period-picker';

export function rowLabel(date: DayKey, aggregation: Aggregation): string {
  if (aggregation === 'week') return `Semaine du ${formatDay.medium(date)}`;
  return aggregation === 'month' ? formatDay.month(date) : formatDay.medium(date);
}

/**
 * Évolution d'un indicateur. Les mesures bruitées affichent les points bruts et une moyenne mobile
 * sur 7 jours ; les cumuls s'affichent en barres.
 */
export function MetricChart({
  metric,
  from,
  to,
  isSmoothed = false,
  reference,
  height,
  aggregation = aggregationFor(from, to),
}: {
  metric: MetricId;
  from: DayKey;
  to: DayKey;
  isSmoothed?: boolean;
  reference?: { value: number; label: string };
  height?: number;
  aggregation?: Aggregation;
}) {
  const { health, format } = useHealth();
  const { label, quantity, aggregation: method, isCumulative } = METRICS[metric];
  const all = comparableSeries(health, metric);
  const points = aggregate(inRange(all, from, to), aggregation, method);
  const showsAverage = isSmoothed && aggregation === 'day';
  const smooth = showsAverage
    ? new Map(movingAverage(all, 7, 3).map((point) => [point.date, point.value]))
    : null;
  const rows: ChartRow[] = points.map((point) => ({
    label: rowLabel(point.date, aggregation),
    tick: formatDay.short(point.date),
    values: { value: point.value, average: smooth?.get(point.date) ?? null },
  }));
  const color = SERIES_COLORS[0];
  const series: TimeSeries[] = showsAverage
    ? [
        { key: 'value', label: 'Mesure', color: '#a8c3a5', type: 'dots' },
        { key: 'average', label: 'Moyenne sur 7 jours', color, type: 'line' },
      ]
    : [{ key: 'value', label, color, type: isCumulative ? 'bar' : 'line' }];
  return (
    <TimeChart
      description={`${label}, du ${formatDay.medium(from)} au ${formatDay.medium(to)}`}
      series={series}
      rows={rows}
      format={(value) => format.text(quantity, value)}
      formatTick={(value) => format.quantity(quantity, value).value}
      tickUnit={tickUnit(quantity)}
      reference={reference}
      height={height}
    />
  );
}

/** Carte : moyenne de la période, écart avec la précédente et courbe. */
export function MetricCard({
  metric,
  from,
  to,
  className,
  action,
  ...chart
}: {
  metric: MetricId;
  from: DayKey;
  to: DayKey;
  className?: string;
  action?: ReactNode;
  isSmoothed?: boolean;
  reference?: { value: number; label: string };
  height?: number;
}) {
  const { health, format } = useHealth();
  const { label, quantity, isEstimate, aggregation } = METRICS[metric];
  const comparison = comparePeriods(comparableSeries(health, metric), from, to);
  // Un cumul se lit au total de la période, pas en moyenne par jour.
  const factor = aggregation === 'sum' ? comparison.coverage : 1;
  const shown =
    comparison.current === null ? null : format.quantity(quantity, comparison.current * factor);
  return (
    <Card className={className}>
      <CardHeader
        title={label}
        description={
          isEstimate
            ? `${metricSource(health, metric)}, non médicale`
            : `Source : ${metricSource(health, metric)}`
        }
        action={action}
      />
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <Metric value={shown?.value ?? null} unit={shown?.unit} />
        {shown && (
          <span className="text-sm text-muted">
            {aggregation === 'sum' ? 'au total' : 'en moyenne'}
            {comparison.difference !== null &&
              `, ${format.delta(quantity, comparison.difference * factor)} par rapport à la période précédente`}
          </span>
        )}
      </div>
      <MetricChart metric={metric} from={from} to={to} {...chart} />
    </Card>
  );
}
