import type { SourceConnection } from '@health/types';
import { cn } from '@health/ui';
import {
  Braces,
  FileSpreadsheet,
  FlaskConical,
  HeartPulse,
  Plug,
  Route,
  Thermometer,
  Webhook,
  type LucideIcon,
} from 'lucide-react';
import Image from 'next/image';
import { LOGOS } from '@/config/logos';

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

/** Sources sans marque : une icône décrit leur nature. */
const GENERIC_ICONS: Record<string, LucideIcon> = {
  laboratory: FlaskConical,
  'blood-pressure': HeartPulse,
  thermometer: Thermometer,
  'sport-files': Route,
  'table-files': FileSpreadsheet,
  'rest-api': Braces,
  webhook: Webhook,
};

export function SourceMark({ id, size = 'md' }: { id: string; size?: 'sm' | 'md' }) {
  const logo = LOGOS[id];
  const Icon = GENERIC_ICONS[id] ?? Plug;
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-control border border-line text-forest',
        size === 'sm' ? 'size-7' : 'size-11',
        !logo && 'bg-sage-soft',
      )}
    >
      {logo ? (
        <Image src={logo} alt="" unoptimized className="size-full" />
      ) : (
        <Icon className={size === 'sm' ? 'size-4' : 'size-5'} strokeWidth={1.75} />
      )}
    </span>
  );
}
