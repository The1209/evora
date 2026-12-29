import { CONNECTIONS } from '@health/connectors';
import { Badge, Card, CardHeader } from '@health/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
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
          <li key={source} className="min-w-0 border-b border-line">
            <Link
              href={`/sources/${source}`}
              className="-mx-2 flex items-center gap-4 rounded-control px-2 py-3 hover:bg-canvas"
            >
              <SourceMark id={source} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{name}</span>
                <span className="hidden text-sm text-muted @md:line-clamp-2">
                  {data.join(', ')}
                </span>
              </span>
              {typeof state !== 'string' && (
                <ConnectionBadge
                  connection={state.connections.find((item) => item.source === source)}
                />
              )}
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
