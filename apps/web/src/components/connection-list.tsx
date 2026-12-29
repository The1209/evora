import { CONNECTIONS, CONNECTORS } from '@health/connectors';
import { Badge, Card, CardHeader } from '@health/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SourceMark } from '@/components/source-status';
import { useConnections } from '@/components/use-connections';
import type { Connection } from '@/data/connections';

function ConnectionBadge({ connection }: { connection: Connection | undefined }) {
  if (!connection) return <span className="text-sm font-semibold text-forest">Connecter</span>;
  if (connection.status === 'expired') return <Badge tone="danger">À reconnecter</Badge>;
  if (connection.isSyncing) return <Badge>Synchronisation…</Badge>;
  if (connection.error === 'session_taken') return <Badge tone="caution">En pause</Badge>;
  if (connection.error || connection.failures.length)
    return <Badge tone="caution">Incomplet</Badge>;
  return <Badge tone="positive">Connecté</Badge>;
}

function SourceLink({
  id,
  name,
  href,
  detail,
  children,
}: {
  id: string;
  name: string;
  href: string;
  detail: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="min-w-0 border-b border-line">
      <Link
        href={href}
        className="-mx-2 flex items-center gap-4 rounded-control px-2 py-3 hover:bg-canvas"
      >
        <SourceMark id={id} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{name}</span>
          {detail}
        </span>
        {children}
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
}

export function ConnectionList() {
  const state = useConnections();
  return (
    <Card>
      <CardHeader
        title="Synchronisation automatique"
        description="Saisissez vos identifiants une fois : les nouvelles mesures arrivent ensuite seules."
      />
      <ul className="grid gap-x-8 @2xl:grid-cols-2">
        {CONNECTIONS.map(({ source, name, data }) => (
          <SourceLink
            key={source}
            id={source}
            name={name}
            href={`/sources/${source}`}
            detail={
              <span className="hidden text-sm text-muted @md:line-clamp-2">{data.join(', ')}</span>
            }
          >
            {typeof state !== 'string' && (
              <ConnectionBadge
                connection={state.connections.find((item) => item.source === source)}
              />
            )}
          </SourceLink>
        ))}
      </ul>
    </Card>
  );
}

const FOOD_APPS = CONNECTORS.filter(
  ({ category, availability }) => category === 'nutrition' && availability === 'available',
);

/** Aucun statut « Connecté » par application : Google ne dit pas laquelle lui envoie les repas. */
export function FoodAppList() {
  return (
    <Card>
      <CardHeader
        title="Repas et alimentation"
        description="Ces applications passent par Google Health : une seule connexion suffit pour toutes."
      />
      <ul className="grid gap-x-8 @2xl:grid-cols-2">
        {FOOD_APPS.map(({ id, name, connection }) => (
          <SourceLink
            key={id}
            id={id}
            name={name}
            href={connection ? `/sources/${connection.source}` : '/nutrition'}
            detail={
              <span className="block text-sm text-muted">
                {connection ? 'Par Google Health' : 'Recherche de produits, sans compte'}
              </span>
            }
          >
            <span className="text-sm font-semibold text-forest">
              {connection ? 'Configurer' : 'Utiliser'}
            </span>
          </SourceLink>
        ))}
      </ul>
    </Card>
  );
}
