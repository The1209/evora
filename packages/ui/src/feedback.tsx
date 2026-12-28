import type { ReactNode } from 'react';
import { cn } from './cn';

type Tone = 'neutral' | 'positive' | 'caution' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'text-muted',
  positive: 'text-forest',
  caution: 'text-caution-ink',
  danger: 'text-danger-ink',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn('text-xs whitespace-nowrap', TONES[tone])}>{children}</span>;
}

export function Notice({
  tone = 'neutral',
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cn(
        'rounded-control border px-4 py-3 text-sm',
        tone === 'danger' ? 'border-danger' : tone === 'caution' ? 'border-caution' : 'border-line',
        className,
      )}
    >
      {title && <p className={cn('font-medium', tone !== 'neutral' && TONES[tone])}>{title}</p>}
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="py-2">
      <p>{title}</p>
      {children && <p className="mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-control bg-line', className)} />;
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1 bg-line"
    >
      <div
        className="h-full bg-forest"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
