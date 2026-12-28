'use client';

import { buttonClass, Card, CardHeader, Notice } from '@health/ui';
import { ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { SourceMark, STATUS_LABELS, StatusDot } from '@/components/source-status';
import { useHealth } from '@/data/provider';
import { getSourcePriority } from '@/data/repository';
import { SOURCE_LABELS } from '@/lib/format';

export function SourcesView() {
  const { health, format } = useHealth();
  const duplicates = health.activities.filter(
    (activity) => activity.duplicateSources.length > 0,
  ).length;
  return (
    <>
      <PageHeader title="Sources de données">
        <Link href="/sources/ajouter" className={buttonClass()}>
          <Plus className="size-4" aria-hidden />
          Ajouter une source
        </Link>
      </PageHeader>
      <Notice tone="caution" title="Connexions simulées">
        Ces sources illustrent le fonctionnement prévu. Aucun compte n’est relié et aucune
        synchronisation n’a lieu.
      </Notice>
      <Card>
        <CardHeader title="Sources de la démonstration" />
        <ul className="divide-y divide-line">
          {health.connections.map((source) => (
            <li key={source.connectorId}>
              <Link
                href={`/sources/${source.connectorId}`}
                className="-mx-2 flex items-center gap-4 rounded-control px-2 py-3 hover:bg-canvas"
              >
                <SourceMark id={source.connectorId} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{source.label}</span>
                  <span className="block truncate text-sm text-muted">
                    {source.categories.join(', ')}
                  </span>
                </span>
                <span className="text-right text-sm">
                  <span className="flex items-center justify-end gap-1.5">
                    <StatusDot status={source.status} />
                    {STATUS_LABELS[source.status]}
                  </span>
                  <span className="hidden text-muted sm:block">
                    {source.lastSyncAt ? format.dateTime(source.lastSyncAt) : 'Jamais'}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Doublons et priorité" />
        <p className="text-sm">
          Quand une même séance arrive de plusieurs sources, une seule est gardée, dans cet ordre :{' '}
          {getSourcePriority()
            .map((source) => SOURCE_LABELS[source])
            .join(', puis ')}
          . {duplicates} doublons ont été écartés, sans rien additionner.
        </p>
        <p className="mt-2 text-sm text-muted">
          Le choix d’une source principale par type de mesure arrivera avec la synchronisation
          (version 0.3).
        </p>
      </Card>
    </>
  );
}
