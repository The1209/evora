import type { SourceConnection } from '@health/types';
import { cn } from '@health/ui';

export const STATUS_LABELS: Record<SourceConnection['status'], string> = {
  synced: 'Synchronisé',
  syncing: 'Synchronisation en cours',
  error: 'Erreur',
  expired: 'Autorisation expirée',
  paused: 'En pause',
};

export function StatusDot({ status }: { status: SourceConnection['status'] }) {
  const color = {
    synced: 'bg-forest',
    syncing: 'bg-sage',
    error: 'bg-danger',
    expired: 'bg-caution',
    paused: 'bg-control',
  }[status];
  return <span aria-hidden className={cn('size-2 shrink-0 rounded-full', color)} />;
}

/** Initiale neutre : les logos des marques demandent l'accord de leurs propriétaires. */
export function SourceMark({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-control bg-sage-soft font-semibold text-forest-deep',
        size === 'sm' ? 'size-7 text-xs' : 'size-10 text-base',
      )}
    >
      {name.charAt(0)}
    </span>
  );
}
