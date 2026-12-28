import type { MetricId } from '@health/types';
import type { ReactNode } from 'react';
import { MetricCard } from './metric-chart';
import { PeriodPicker, type usePeriod } from './period-picker';

/** Courbes d'une rubrique. */
export function Trends({
  period,
  metrics,
  description,
  unsmoothed = [],
  hasPicker = true,
  children,
}: {
  period: ReturnType<typeof usePeriod>;
  metrics: readonly MetricId[];
  description?: string;
  unsmoothed?: readonly MetricId[];
  /** Faux si la page choisit déjà la période plus haut. */
  hasPicker?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="space-y-6">
      <div className="border-t border-line pt-4 sm:pt-5">
        <h2 className="text-lg font-semibold">Tendances</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
        {hasPicker && (
          <div className="mt-2">
            <PeriodPicker period={period} />
          </div>
        )}
      </div>
      <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
        {metrics.map((metric) => (
          <MetricCard
            key={metric}
            metric={metric}
            from={period.from}
            to={period.to}
            isSmoothed={!unsmoothed.includes(metric)}
          />
        ))}
        {children}
      </div>
    </section>
  );
}
