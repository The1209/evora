import type { MetricId } from '@health/types';
import { Disclosure } from '@health/ui';
import type { ReactNode } from 'react';
import { MetricCard } from './metric-chart';
import { PeriodPicker, type usePeriod } from './period-picker';

/** Graphiques d'une rubrique, repliés par défaut. */
export function Trends({
  period,
  metrics,
  description,
  unsmoothed = [],
  children,
}: {
  period: ReturnType<typeof usePeriod>;
  metrics: readonly MetricId[];
  description: string;
  unsmoothed?: readonly MetricId[];
  children?: ReactNode;
}) {
  return (
    <Disclosure title="Tendances" description={description}>
      <PeriodPicker period={period} />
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
    </Disclosure>
  );
}
