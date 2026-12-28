import type { Activity, ActivitySample, Sport } from '@health/types';
import { cn, RAMP, SegmentBar } from '@health/ui';
import {
  Bike,
  CircleEllipsis,
  Dumbbell,
  Footprints,
  Mountain,
  MountainSnow,
  Trees,
  Users,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { formatDay, formatMinutes, SPORT_LABELS, type Formatter } from '@/lib/format';

const ICONS: Record<Sport, LucideIcon> = {
  run: Footprints,
  trail: Trees,
  ride: Bike,
  hike: Mountain,
  walk: Footprints,
  swim: Waves,
  strength: Dumbbell,
  ski: MountainSnow,
  team: Users,
  other: CircleEllipsis,
};

export function SportIcon({ sport, className }: { sport: Sport; className?: string }) {
  const Icon = ICONS[sport];
  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-control bg-sage-soft text-forest',
        className,
      )}
    >
      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
    </span>
  );
}

export function ActivityRow({ activity, format }: { activity: Activity; format: Formatter }) {
  const facts = [
    formatMinutes(activity.durationSeconds / 60),
    activity.distanceMeters && format.text('kilometers', activity.distanceMeters / 1000),
    activity.elevationGainMeters && `D+ ${format.text('meters', activity.elevationGainMeters)}`,
  ].filter(Boolean);
  return (
    <Link
      href={`/activite/${activity.id}`}
      className="-mx-2 flex items-center gap-3 rounded-control px-2 py-2.5 hover:bg-canvas"
    >
      <SportIcon sport={activity.sport} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{activity.title}</span>
        <span className="block text-xs text-muted">
          {SPORT_LABELS[activity.sport]}, {formatDay.medium(activity.date)}
        </span>
      </span>
      <span className="text-right text-sm tabular-nums">
        <span className="block font-semibold">{facts[0]}</span>
        <span className="block text-xs text-muted">{facts.slice(1).join(' · ')}</span>
      </span>
    </Link>
  );
}

export function ZoneBar({ zones }: { zones: readonly number[] }) {
  return (
    <SegmentBar
      segments={zones.map((seconds, index) => ({
        key: String(index),
        label: `Zone ${index + 1}`,
        value: seconds,
        display: formatMinutes(seconds / 60),
        color: RAMP[index]!,
      }))}
    />
  );
}

/** Tracé relatif au départ : aucune carte externe, aucune coordonnée absolue. */
export function RouteTrace({ samples, label }: { samples: ActivitySample[]; label: string }) {
  const xs = samples.map((sample) => sample.x);
  const ys = samples.map((sample) => sample.y);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const size = Math.max(maxX - minX, maxY - minY);
  if (!Number.isFinite(size) || size === 0) return null;
  const pad = size * 0.08;
  const points = samples
    .map((sample) => `${sample.x.toFixed(1)},${(-sample.y).toFixed(1)}`)
    .join(' ');
  const [start, end] = [samples[0]!, samples.at(-1)!];
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${minX - pad} ${-maxY - pad} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad}`}
      className="h-72 w-full rounded-control bg-canvas"
    >
      <polyline
        points={points}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth={3}
        vectorEffect="non-scaling-stroke"
        className="stroke-forest"
      />
      <circle cx={end.x} cy={-end.y} r={size * 0.018} className="fill-caution" />
      <circle cx={start.x} cy={-start.y} r={size * 0.018} className="fill-forest-deep" />
    </svg>
  );
}
