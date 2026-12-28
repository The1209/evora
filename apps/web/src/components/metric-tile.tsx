'use client';

import type { DayKey, MetricId } from '@health/types';
import { Metric, PersonalRange } from '@health/ui';
import { useHealth } from '@/data/provider';
import { baseline, latestUpTo, METRICS, valueOn, metricSource } from '@/features/metrics';
import { formatDay } from '@/lib/format';

/** Indicateur clé situé dans la plage personnelle habituelle. */
export function MetricTile({ metric, date }: { metric: MetricId; date: DayKey }) {
  const { health, format } = useHealth();
  const definition = METRICS[metric];
  const isOngoing = definition.isCumulative && date === health.today;
  // La composition corporelle garde sa dernière pesée ; les autres mesures valent pour le jour même.
  const measured =
    definition.category === 'body'
      ? latestUpTo(health, metric, date)
      : { date, value: valueOn(health, metric, date) };
  const value = measured?.value ?? null;
  const reference = baseline(health, metric, date);
  const shown = value === null ? null : format.quantity(definition.quantity, value);
  const usual = reference && format.text(definition.quantity, reference.mean);
  return (
    <article className="flex min-w-0 flex-col rounded-card border border-line bg-surface p-4 shadow-card">
      <h3 className="text-sm text-muted">{definition.label}</h3>
      <div className="mt-1 mb-3 min-h-8">
        <Metric value={shown?.value ?? null} unit={shown?.unit} />
      </div>
      <div className="mt-auto space-y-2">
        {value !== null && reference && !isOngoing && (
          <PersonalRange
            value={value}
            low={reference.mean - reference.deviation}
            high={reference.mean + reference.deviation}
            label={`${definition.label} : ${shown!.value} ${shown!.unit}, habitude personnelle ${usual}`}
          />
        )}
        <p className="text-xs text-muted">
          {isOngoing ? 'En cours, ' : ''}
          {usual
            ? `${isOngoing ? 'habitude' : 'Habitude'} ${usual}`
            : `${isOngoing ? 'habitude' : 'Habitude'} non établie`}
        </p>
        <p className="text-xs text-muted">
          {definition.isEstimate ? 'Estimation' : metricSource(health, metric)}
          {measured &&
            value !== null &&
            measured.date !== date &&
            `, ${formatDay.short(measured.date)}`}
        </p>
      </div>
    </article>
  );
}
