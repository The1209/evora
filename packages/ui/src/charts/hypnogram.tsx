import type { ReactNode } from 'react';

export interface HypnogramSegment {
  key: string;
  /** 0 en haut (éveil) à 3 en bas (profond). */
  level: number;
  start: number;
  duration: number;
  color: string;
  label: string;
}

/** Enchaînement des phases de sommeil sur une nuit. */
export function Hypnogram({
  description,
  segments,
  levels,
  startLabel,
  endLabel,
}: {
  description: string;
  segments: HypnogramSegment[];
  levels: string[];
  startLabel: string;
  endLabel: ReactNode;
}) {
  const total = Math.max(1, ...segments.map((segment) => segment.start + segment.duration));
  const rowHeight = 34;
  return (
    <div className="flex gap-3">
      <ul className="shrink-0 text-xs text-muted" aria-hidden>
        {levels.map((level) => (
          <li key={level} className="flex items-center" style={{ height: rowHeight }}>
            {level}
          </li>
        ))}
      </ul>
      <div className="min-w-0 flex-1">
        <div
          role="img"
          aria-label={description}
          className="relative"
          style={{ height: rowHeight * levels.length }}
        >
          {levels.map((level, index) => (
            <div
              key={level}
              className="absolute inset-x-0 h-px bg-line"
              style={{ top: rowHeight * (index + 0.5) }}
            />
          ))}
          {segments.map((segment) => (
            <div
              key={segment.key}
              title={segment.label}
              className="absolute rounded-sm"
              style={{
                left: `${(segment.start / total) * 100}%`,
                width: `calc(${(segment.duration / total) * 100}% - 1px)`,
                minWidth: 2,
                top: segment.level * rowHeight + 7,
                height: rowHeight - 14,
                background: segment.color,
              }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </div>
      </div>
    </div>
  );
}
