'use client';

import { CONNECTORS, METHOD_LABELS } from '@health/connectors';
import { Badge, Button, Card, CardHeader, DataList, EmptyState, Notice } from '@health/ui';
import { PageHeader } from '@/components/page-header';
import { STATUS_LABELS } from '@/components/source-status';
import { useHealth } from '@/data/provider';
import { formatNumber } from '@/lib/format';

export function SourceView({ id }: { id: string }) {
  const { health, format } = useHealth();
  const connection = health.connections.find((item) => item.connectorId === id);
  const connector = CONNECTORS.find((item) => item.id === id);
  const back = { href: '/sources', label: 'Sources de données' };
  if (!connection || !connector) {
    return (
      <>
        <PageHeader title="Source introuvable" back={back} />
        <Card>
          <EmptyState title="Cette source n’est pas connectée" />
        </Card>
      </>
    );
  }
  const { source } = connection;
  const counts = [
    {
      label: 'Séances retenues',
      value: health.activities.filter((item) => item.source === source).length,
    },
    {
      label: 'Séances écartées comme doublons',
      value: health.activities.filter((item) => item.duplicateSources.includes(source)).length,
    },
    { label: 'Nuits', value: health.nights.filter((item) => item.source === source).length },
    { label: 'Pesées', value: health.body.filter((item) => item.source === source).length },
  ].filter((item) => item.value > 0);
  return (
    <>
      <PageHeader title={connection.label} description={connector.description} back={back} />
      <Notice tone="caution" title="Connexion simulée">
        Les données de cette source sont fictives et aucun compte n’est relié.
      </Notice>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Synchronisation"
            action={
              <Badge tone={connection.status === 'synced' ? 'positive' : 'caution'}>
                {STATUS_LABELS[connection.status]}
              </Badge>
            }
          />
          <DataList
            items={[
              {
                label: 'Dernière synchronisation',
                value: connection.lastSyncAt ? format.dateTime(connection.lastSyncAt) : 'Jamais',
              },
              { label: 'Prochaine synchronisation', value: 'Aucune' },
              { label: 'Méthode prévue', value: METHOD_LABELS[connector.method] },
              { label: 'Données', value: connection.categories.join(', ') },
            ]}
          />
          <div className="mt-5 flex flex-wrap gap-2">
            {['Synchroniser', 'Suspendre', 'Déconnecter'].map((label) => (
              <Button key={label} variant="secondary" disabled>
                {label}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            Ces actions seront actives avec le moteur de synchronisation (version 0.3).
          </p>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Données fictives rattachées" />
            <DataList
              items={counts.map((item) => ({ label: item.label, value: formatNumber(item.value) }))}
            />
          </Card>
          <Card>
            <CardHeader title="Condition d’accès réelle" />
            <p className="text-sm">{connector.constraint}</p>
            {connector.alternative && (
              <p className="mt-2 text-sm">Autre possibilité : {connector.alternative}</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
