import type { Goal } from '@health/types';
import { ProgressBar } from '@health/ui';
import { goalTitle, type GoalStatus } from '@/features/goals';
import { METRICS } from '@/features/metrics';
import type { Formatter } from '@/lib/format';

export function GoalSummary({
  goal,
  status,
  format,
}: {
  goal: Goal;
  status: GoalStatus;
  format: Formatter;
}) {
  const { quantity } = METRICS[goal.metric];
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{goalTitle(goal)}</span>
        <span className="tabular-nums">
          {status.current === null ? 'Non mesuré' : format.text(quantity, status.current)}
          <span className="text-muted"> sur {format.text(quantity, goal.target)}</span>
        </span>
      </div>
      <ProgressBar value={status.progress} label={`Progression : ${goalTitle(goal)}`} />
    </div>
  );
}
