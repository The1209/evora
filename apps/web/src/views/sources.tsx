'use client';

import { SOURCE_PRIORITY } from '@health/analytics';
import { buttonClass, Card, CardHeader, Disclosure, EmptyState } from '@health/ui';
import { ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { SourceMark } from '@/components/source-status';
import { ConnectionList } from '@/components/connection-list';
import { useHealth } from '@/data/provider';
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
          Importer des données
        </Link>
      </PageHeader>
      <ConnectionList />
      <Card>
        <CardHeader title="Vos données" />
        {health.connections.length ? (
          <ul className="divide-y divide-line">
            {health.connections.map(({ source, lastImportAt, fileName }) => (
              <li key={source}>
                <Link
                  href={`/sources/${source}`}
                  className="-mx-2 flex items-center gap-4 rounded-control px-2 py-3 hover:bg-canvas"
                >
                  <SourceMark id={source} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{SOURCE_LABELS[source]}</span>
                    <span className="block truncate text-sm text-muted">
                      {fileName ?? 'Synchronisation automatique'}
                    </span>
                  </span>
                  <span className="text-right text-sm">
                    <span className="block">Mis à jour</span>
                    <span className="block text-muted">{format.dateTime(lastImportAt)}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Aucune source pour l’instant"
            action={
              <Link href="/sources/ajouter" className={buttonClass()}>
                Importer mes données
              </Link>
            }
          />
        )}
      </Card>
      <Disclosure title="Doublons et priorité">
        <Card>
          <p className="text-sm">
            Quand une même mesure arrive de plusieurs sources, une seule est gardée, dans cet ordre
            : {SOURCE_PRIORITY.map((source) => SOURCE_LABELS[source]).join(', puis ')}. Rien n’est
            additionné. Séances en double écartées : {duplicates}.
          </p>
        </Card>
      </Disclosure>
    </>
  );
}
