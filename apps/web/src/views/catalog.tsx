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
  Card,
  DataList,
  Dialog,
  EmptyState,
  Notice,
  SearchField,
  SelectField,
} from '@health/ui';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { SourceMark } from '@/components/source-status';

const TONES: Record<ConnectorAvailability, 'positive' | 'neutral' | 'caution' | 'danger'> = {
  available: 'positive',
  planned: 'neutral',
  restricted: 'caution',
  unavailable: 'danger',
};

export function CatalogView() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ConnectorCategory | 'all'>('all');
  const [selected, setSelected] = useState<ConnectorDefinition | null>(null);
  const results = searchConnectors(query, category);
  return (
    <>
      <PageHeader
        title="Ajouter une source"
        back={{ href: '/sources', label: 'Sources de données' }}
      />
      <Notice tone="caution" title="Aucune connexion n’est encore possible">
        Ce catalogue présente les intégrations envisagées et leurs conditions d’accès. Les premiers
        imports de fichiers sont prévus en version 0.2.
      </Notice>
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
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {results.map((connector) => (
            <li
              key={connector.id}
              className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-card"
            >
              <div className="flex items-start gap-3">
                <SourceMark name={connector.name} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{connector.name}</h2>
                  <p className="text-sm text-muted">{METHOD_LABELS[connector.method]}</p>
                </div>
                <Badge tone={TONES[connector.availability]}>
                  {AVAILABILITY_LABELS[connector.availability]}
                </Badge>
              </div>
              <p className="mt-3 text-sm">{connector.description}</p>
              <p className="mt-1 mb-4 text-sm text-muted">{connector.data.join(', ')}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-auto self-start"
                aria-label={`Conditions d’accès : ${connector.name}`}
                onClick={() => setSelected(connector)}
              >
                Conditions d’accès
              </Button>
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
      <Dialog
        title={selected?.name ?? ''}
        isOpen={selected !== null}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <p>{selected.constraint}</p>
            {selected.alternative && <p>Autre possibilité : {selected.alternative}</p>}
            <DataList
              items={[
                { label: 'Statut', value: AVAILABILITY_LABELS[selected.availability] },
                { label: 'Connexion', value: METHOD_LABELS[selected.method] },
                { label: 'Version visée', value: selected.targetVersion ?? 'Non planifiée' },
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
