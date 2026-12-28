import { cn } from '../cn';
import { RAMP } from './palette';

export interface Segment {
  key: string;
  label: string;
  value: number;
  display: string;
  color: string;
}

/** Répartition d'un tout : barre segmentée et légende chiffrée. */
export function SegmentBar({ segments, className }: { segments: Segment[]; className?: string }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) return null;
  return (
    <div className={className}>
      <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {segments
          .filter((segment) => segment.value > 0)
          .map((segment) => (
            <div
              key={segment.key}
              style={{ width: `${(segment.value / total) * 100}%`, background: segment.color }}
            />
          ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-baseline justify-between gap-2">
            <span className="flex min-w-0 items-baseline gap-1.5 text-muted">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-sm"
                style={{ background: segment.color }}
              />
              {segment.label}
            </span>
            <span className="font-semibold whitespace-nowrap tabular-nums">{segment.display}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Position du jour dans la plage personnelle habituelle (moyenne ± écart type). */
export function PersonalRange({
  value,
  low,
  high,
  label,
}: {
  value: number;
  low: number;
  high: number;
  label: string;
}) {
  const span = high - low || 1;
  const min = low - span;
  const position = Math.min(98, Math.max(2, ((value - min) / (span * 3)) * 100));
  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className="relative h-1.5 rounded-full bg-line"
    >
      <div className="absolute inset-y-0 left-1/3 w-1/3 rounded-full bg-sage" />
      <div
        className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-forest"
        style={{ left: `${position}%` }}
      />
    </div>
  );
}

/** Calendrier d'intensité : une colonne par semaine, du lundi au dimanche. */
export function CalendarHeatmap({
  description,
  weeks,
}: {
  description: string;
  /** `level` de 0 (aucune activité) à 5 ; `null` hors période. */
  weeks: {
    key: string;
    month: string | null;
    days: { key: string; label: string; level: number | null }[];
  }[];
}) {
  return (
    <div className="overflow-x-auto pb-1" role="region" aria-label={description} tabIndex={0}>
      <div className="flex gap-1">
        {weeks.map((week) => (
          <div key={week.key} className="flex flex-col gap-1">
            <span className="h-4 w-3.5 text-xs whitespace-nowrap text-muted">{week.month}</span>
            {week.days.map((day) => (
              <span
                key={day.key}
                title={day.level === null ? undefined : day.label}
                className={cn(
                  'size-3.5 rounded-sm',
                  day.level === null ? 'invisible' : 'bg-canvas ring-1 ring-line ring-inset',
                )}
                style={
                  day.level ? { background: RAMP[day.level - 1], boxShadow: 'none' } : undefined
                }
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
