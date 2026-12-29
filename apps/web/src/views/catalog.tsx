'use client';

import {
  AVAILABILITY_LABELS,
  CONNECTOR_CATEGORIES,
  METHOD_LABELS,
  searchConnectors,
  type ConnectorAvailability,
  type ConnectorCategory,
  type ConnectorDefinition,
} from '@health/connectors';
import {
  Badge,
  Button,
  buttonClass,
  Card,
  cn,
  DataList,
  Dialog,
  EmptyState,
  SearchField,
  SelectField,
} from '@health/ui';
import Link from 'next/link';
import { useState } from 'react';
import { ImportCard } from '@/components/import-card';
import { PageHeader } from '@/components/page-header';
import { SourceMark } from '@/components/source-status';

const TONES: Record<ConnectorAvailability, 'positive' | 'neutral' | 'caution' | 'danger'> = {
  available: 'positive',
  planned: 'neutral',
  restricted: 'caution',
  unavailable: 'danger',
};

const guideLabel = ({ guide, method }: ConnectorDefinition) =>
  !guide ? 'Conditions d’accès' : method === 'open-api' ? 'Mode d’emploi' : 'Obtenir mon fichier';

export function CatalogView() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ConnectorCategory | 'all'>('all');
  const [selected, setSelected] = useState<ConnectorDefinition | null>(null);
  // Ce qui fonctionne aujourd'hui passe avant ce qui est prévu.
  const [showsPlanned, setShowsPlanned] = useState(false);
  const found = searchConnectors(query, category).sort(
    (a, b) => Number(b.availability === 'available') - Number(a.availability === 'available'),
  );
  const isFiltered = query.trim() !== '' || category !== 'all';
  const results =
    isFiltered || showsPlanned
      ? found
      : found.filter((connector) => connector.availability === 'available');
  return (
    <>
      <PageHeader
        title="Importer des données"
        back={{ href: '/sources', label: 'Sources de données' }}
      />
      <ImportCard />
      <h2 className="pt-4 text-xl font-semibold">D’où viennent vos données ?</h2>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_260px] sm:items-end">
        <SearchField
          label="Rechercher un service ou une donnée"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <SelectField
          label="Catégorie"
          value={category}
          options={[
            { value: 'all', label: 'Toutes' },
            ...Object.entries(CONNECTOR_CATEGORIES).map(([value, label]) => ({ value, label })),
          ]}
          onChange={(event) => setCategory(event.target.value as ConnectorCategory | 'all')}
        />
      </div>
      <p className="text-sm text-muted" role="status">
        {results.length} {results.length > 1 ? 'intégrations' : 'intégration'}
      </p>
      {results.length ? (
        <ul className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
          {results.map((connector) => (
            <li key={connector.id} className="flex flex-col border-t border-line pt-5">
              <div className="flex items-start gap-3">
                <SourceMark id={connector.id} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{connector.name}</h2>
                  <p className="text-sm text-muted">{METHOD_LABELS[connector.method]}</p>
                </div>
                <Badge tone={TONES[connector.availability]}>
                  {AVAILABILITY_LABELS[connector.availability]}
                </Badge>
              </div>
              <p className="mt-3 text-sm">{connector.description}</p>
              <p className="mt-1 text-sm text-muted @max-md:hidden">{connector.data.join(', ')}</p>
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                {connector.connection && (
                  <Link
                    href={`/sources/${connector.connection.source}`}
                    className={buttonClass({ size: 'sm' })}
                    aria-label={`Connecter : ${connector.name}`}
                  >
                    Connecter
                  </Link>
                )}
                <Button
                  variant={connector.guide && !connector.connection ? 'primary' : 'secondary'}
                  size="sm"
                  aria-label={`${guideLabel(connector)} : ${connector.name}`}
                  onClick={() => setSelected(connector)}
                >
                  {guideLabel(connector)}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Card>
          <EmptyState
            title="Aucune intégration trouvée"
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
              >
                Effacer les filtres
              </Button>
            }
          />
        </Card>
      )}
      {results.length < found.length && (
        <Button
          variant="secondary"
          className="h-auto min-h-10 w-full py-2 whitespace-normal"
          onClick={() => setShowsPlanned(true)}
        >
          Voir aussi les {found.length - results.length} services prévus ou indisponibles
        </Button>
      )}
      <Dialog
        title={selected?.name ?? ''}
        isOpen={selected !== null}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            {selected.guide && (
              <ol className="list-decimal space-y-2 pl-5">
                {selected.guide.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}
            <p className={cn(selected.guide && 'text-muted')}>{selected.constraint}</p>
            {selected.alternative && <p>Autre possibilité : {selected.alternative}</p>}
            <DataList
              items={[
                { label: 'Statut', value: AVAILABILITY_LABELS[selected.availability] },
                { label: 'Connexion', value: METHOD_LABELS[selected.method] },
                ...(selected.availability === 'available'
                  ? []
                  : [{ label: 'Version visée', value: selected.targetVersion ?? 'Non planifiée' }]),
                {
                  label: 'Conditions recherchées',
                  value: selected.isVerified ? 'Oui, décembre 2026' : 'Pas encore',
                },
              ]}
            />
          </div>
        )}
      </Dialog>
    </>
  );
}
