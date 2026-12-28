'use client';

import type { DayKey, MetricId } from '@health/types';
import { Metric } from '@health/ui';
import Link from 'next/link';
import { useHealth } from '@/data/provider';
import type { DataCategory } from '@/data/settings';
import { baseline, latestUpTo, METRICS, valueOn } from '@/features/metrics';
import { formatDay } from '@/lib/format';

const PAGES: Record<DataCategory, string> = {
  sleep: '/sommeil',
  activity: '/activite',
  nutrition: '/nutrition',
  body: '/composition',
  medical: '/sante',
};
const RECOVERY: MetricId[] = ['recovery', 'hrv', 'restingHeartRate', 'stress'];
const pageOf = (metric: MetricId) =>
  RECOVERY.includes(metric) ? '/recuperation' : PAGES[METRICS[metric].category];

/** Indicateur clé, comparé en mots à l'habitude ; toucher la tuile ouvre le détail. */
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
  const gap =
    value !== null && reference ? (value - reference.mean) / (reference.deviation || 1) : null;
  const comparison = !usual
    ? 'Habitude non établie'
    : isOngoing || gap === null
      ? `${isOngoing ? 'En cours, habitude' : 'Habitude'} ${usual}`
      : Math.abs(gap) < 1
        ? 'Comme d’habitude'
        : `${gap > 0 ? 'Au-dessus' : 'En dessous'} de votre habitude (${usual})`;
  return (
    <Link
      href={pageOf(metric)}
      className="flex min-w-0 flex-col rounded-card border border-line bg-surface p-5 shadow-card hover:border-sage"
    >
      <h3 className="text-sm text-muted">{definition.label}</h3>
      <p className="mt-2 mb-1">
        <Metric value={shown?.value ?? null} unit={shown?.unit} />
      </p>
      <p className="text-sm text-muted">
        {comparison}
        {measured &&
          value !== null &&
          measured.date !== date &&
          `, ${formatDay.short(measured.date)}`}
      </p>
    </Link>
  );
}
