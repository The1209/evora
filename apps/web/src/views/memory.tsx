'use client';

import { KINDS, matchesSearch, type EntryKind } from '@health/evolution';
import {
  Button,
  Card,
  CardHeader,
  Dialog,
  Disclosure,
  EmptyState,
  SearchField,
  SelectField,
  useToast,
} from '@health/ui';
import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { EntryList } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useJournal } from '@/components/use-journal';
import { deleteAllEntries } from '@/data/journal';
import { useHealth } from '@/data/provider';
import { downloadFile } from '@/lib/download';

export function MemoryView() {
  const { health } = useHealth();
  const toast = useToast();
  const entries = useJournal();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const found = entries.filter(
    (entry) =>
      (!filter || (filter === 'shared' ? entry.isShared : entry.kind === filter)) &&
      matchesSearch(entry, query),
  );
  const shared = entries.filter(({ isShared }) => isShared).length;
  return (
    <>
      <PageHeader
        title="Ma mémoire"
        description="Tout ce que vous avez écrit, à relire, modifier ou supprimer."
      />
      <Card>
        <div className="mb-3 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
          <SearchField
            label="Rechercher dans mes écrits"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <SelectField
            label="Afficher"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            options={[
              { value: '', label: 'Tous les écrits' },
              { value: 'shared', label: `Partagés avec l’assistant (${shared})` },
              ...(Object.keys(KINDS) as EntryKind[]).map((value) => ({
                value,
                label: KINDS[value].plural,
              })),
            ]}
          />
        </div>
        {found.length ? (
          <EntryList key={`${filter}${query}`} entries={found} showsKind />
        ) : (
          <EmptyState title={entries.length ? 'Aucun écrit trouvé' : 'Rien d’écrit encore'} />
        )}
      </Card>
      <Disclosure title="Exporter ou effacer" description="Vos écrits vous appartiennent">
        <Card>
          <CardHeader title={`${entries.length} ${entries.length > 1 ? 'écrits' : 'écrit'}`} />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                downloadFile(
                  `ecrits-${health.today}.json`,
                  JSON.stringify({ format: 1, entries }, null, 2),
                  'application/json',
                )
              }
            >
              <Download className="size-4" aria-hidden />
              Exporter mes écrits
            </Button>
            <Button variant="danger" onClick={() => setIsDeleting(true)}>
              <Trash2 className="size-4" aria-hidden />
              Effacer mes écrits
            </Button>
          </div>
        </Card>
      </Disclosure>
      <Dialog
        title="Effacer tous vos écrits ?"
        isOpen={isDeleting}
        onClose={() => setIsDeleting(false)}
      >
        <p className="text-sm">
          Journal, réflexions, décisions, visions, fiches et échanges seront supprimés de votre
          compte. Vos données de santé restent. Cette action est irréversible : pensez à exporter
          avant.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setIsDeleting(false)}>
            Annuler
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              const isDone = await deleteAllEntries();
              setIsDeleting(false);
              toast(isDone ? 'Écrits effacés' : 'Non effacés : le service ne répond pas.');
            }}
          >
            Tout effacer
          </Button>
        </div>
      </Dialog>
    </>
  );
}
