'use client';

import { inRange } from '@health/analytics';
import type { MetricId } from '@health/types';
import { Card, CardHeader } from '@health/ui';
import Link from 'next/link';
import { useHealth } from '@/data/provider';
import { METRICS, metricSeries } from '@/features/metrics';
import { ActivityRow } from './activity-parts';
import { MetricTrend } from './metric-trend';
import { PeriodPicker, usePeriod } from './period-picker';
import { SleepStagesChart } from './sleep-stages-chart';

const GROUPS: { id: string; title: string; href: string; metrics: MetricId[] }[] = [
  { id: 'sleep', title: 'Sommeil', href: '/sommeil', metrics: ['sleepDuration', 'sleepScore'] },
  {
    id: 'recovery',
    title: 'Récupération et cœur',
    href: '/recuperation',
    metrics: ['recovery', 'hrv', 'restingHeartRate', 'stress'],
  },
  {
    id: 'activity',
    title: 'Activité et sport',
    href: '/activite',
    metrics: ['steps', 'energySpent', 'trainingMinutes', 'trainingLoad'],
  },
  {
    id: 'body',
    title: 'Poids et composition',
    href: '/composition',
    metrics: ['weight', 'bodyFat', 'muscleMass'],
  },
  {
    id: 'nutrition',
    title: 'Nutrition',
    href: '/nutrition',
    metrics: ['energyIntake', 'protein', 'hydration'],
  },
];

/** Toutes les mesures importantes, avec leur courbe. Un indicateur jamais mesuré est seulement nommé. */
export function HealthOverview() {
  const { health, format } = useHealth();
  const period = usePeriod('30');
  const isMeasured = (metric: MetricId) =>
    metricSeries(health, metric).some(({ value }) => value !== null);
  const nights = inRange(health.nights, period.from, period.to).slice(-14);
  const activities = inRange(health.activities, period.from, period.to).slice(0, 3);
  const missing = GROUPS.flatMap(({ metrics }) => metrics).filter((metric) => !isMeasured(metric));
  return (
    <>
      <section aria-label="Période des courbes" className="border-t border-line pt-4 sm:pt-5">
        <h2 className="mb-2 text-lg font-semibold">Mes données</h2>
        <PeriodPicker period={period} />
      </section>
      {GROUPS.map(({ id, title, href, metrics }) => {
        const measured = metrics.filter(isMeasured);
        if (!measured.length) return null;
        return (
          <Card key={id}>
            <CardHeader
              title={title}
              action={
                <Link
                  href={href}
                  aria-label={`Détail : ${title}`}
                  className="flex shrink-0 items-center text-sm text-forest hover:underline pointer-coarse:min-h-11"
                >
                  Détail
                </Link>
              }
            />
            <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
              {measured.map((metric) => (
                <MetricTrend key={metric} metric={metric} date={period.to} from={period.from} />
              ))}
              {id === 'sleep' && nights.length > 0 && (
                <div className="min-w-0 @2xl:col-span-2">
                  <h3 className="mb-1 text-sm text-muted">Phases des dernières nuits</h3>
                  <SleepStagesChart nights={nights} height={180} />
                </div>
              )}
            </div>
            {id === 'activity' && activities.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm text-muted">Dernières séances</h3>
                <div className="divide-y divide-line">
                  {activities.map((activity) => (
                    <ActivityRow key={activity.id} activity={activity} format={format} />
                  ))}
                </div>
              </div>
            )}
          </Card>
        );
      })}
      {missing.length > 0 && (
        <p className="text-sm text-muted">
          Pas encore de mesure : {missing.map((metric) => METRICS[metric].label).join(', ')}.
        </p>
      )}
    </>
  );
}
