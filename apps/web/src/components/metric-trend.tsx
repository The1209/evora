import type { DayKey, MetricId } from '@health/types';
import { MetricChart } from './metric-chart';
import { MetricTile } from './metric-tile';

/** Pesées et mesures irrégulières : points bruts et moyenne sur 7 jours. */
const SMOOTHED: readonly MetricId[] = ['weight', 'bodyFat', 'muscleMass'];

/** Valeur du jour comparée à l'habitude, puis sa courbe sur la période. */
export function MetricTrend({
  metric,
  date,
  from,
}: {
  metric: MetricId;
  date: DayKey;
  from: DayKey;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-1">
      <MetricTile metric={metric} date={date} />
      <MetricChart
        metric={metric}
        from={from}
        to={date}
        isSmoothed={SMOOTHED.includes(metric)}
        height={150}
      />
    </div>
  );
}
