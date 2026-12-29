import type { ReactNode } from 'react';
import { cn } from './cn';

/** Une section, séparée de la précédente par un simple filet. */
export function Card({
  id,
  className,
  children,
}: {
  /** Pour y mener par un lien. */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn('min-w-0 border-t border-line pt-4 sm:pt-5', className)}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3 sm:mb-4">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {/* Une zone de 44 px au doigt, sans écarter le titre du contenu. */}
      {action && <div className="shrink-0 pointer-coarse:-my-2">{action}</div>}
    </div>
  );
}

/** Valeur avec son unité, sans les séparer en fin de ligne. */
export function Metric({
  value,
  unit,
  size = 'md',
}: {
  /** `null` affiche l'absence de donnée. */
  value: string | null;
  unit?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  if (value === null) return <span className="text-sm text-muted">Non mesuré</span>;
  const scale = { sm: 'text-lg', md: 'text-2xl', lg: 'text-4xl' }[size];
  return (
    <span className="whitespace-nowrap">
      <span className={cn('font-semibold', scale)}>{value}</span>
      {unit && <span className="ml-1 text-sm text-muted">{unit}</span>}
    </span>
  );
}

/** Liste de couples libellé / valeur. */
export function DataList({
  items,
}: {
  items: { label: string; value: ReactNode; hint?: string }[];
}) {
  return (
    <dl className="divide-y divide-line">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
        >
          <dt className="text-sm text-muted">
            {item.label}
            {item.hint && <span className="block text-xs">{item.hint}</span>}
          </dt>
          <dd className="text-right text-sm tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
