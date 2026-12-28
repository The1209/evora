'use client';

import {
  Button,
  buttonClass,
  Card,
  CardHeader,
  DataList,
  Dialog,
  EmptyState,
  Notice,
  useToast,
} from '@health/ui';
import { Trash2, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { useHealth } from '@/data/provider';
import { dataStore, deleteSource } from '@/data/repository';
import { formatNumber, SOURCE_LABELS } from '@/lib/format';

export function SourceView({ id }: { id: string }) {
  const { health, format } = useHealth();
  const toast = useToast();
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const connection = health.connections.find((item) => item.source === id);
  const back = { href: '/sources', label: 'Sources de données' };
  if (!connection) {
    return (
      <>
        <PageHeader title="Source introuvable" back={back} />
        <Card>
          <EmptyState title="Aucune donnée importée de cette source" />
        </Card>
      </>
    );
  }
  const { source } = connection;
  const label = SOURCE_LABELS[source];
  const { records } = dataStore.getSnapshot();
  const count = (kind: string) =>
    formatNumber(records.filter((item) => item.source === source && item.kind === kind).length);
  const remove = async () => {
    setIsPending(true);
    const isDone = await deleteSource(source);
    setIsPending(false);
    if (!isDone) {
      toast('Le service ne répond pas. Rien n’a été supprimé.');
      return;
    }
    toast(`Données ${label} supprimées`);
    router.replace('/sources');
  };
  return (
    <>
      <PageHeader title={label} back={back} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Dernier import" />
          <DataList
            items={[
              { label: 'Date', value: format.dateTime(connection.lastImportAt) },
              { label: 'Fichier', value: connection.fileName },
            ]}
          />
          <p className="mt-4 text-sm text-muted">
            Pour ajouter les jours récents, importez un nouvel export. Les mesures déjà présentes
            sont mises à jour, sans doublon.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/sources/ajouter" className={buttonClass()}>
              <Upload className="size-4" aria-hidden />
              Importer
            </Link>
            <Button variant="danger" onClick={() => setIsDeleting(true)}>
              <Trash2 className="size-4" aria-hidden />
              Supprimer ces données
            </Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Mesures enregistrées" />
          <DataList
            items={[
              { label: 'Séances', value: count('activity') },
              { label: 'Nuits', value: count('night') },
              { label: 'Jours de suivi', value: count('daily') },
              { label: 'Pesées', value: count('body') },
            ]}
          />
        </Card>
      </div>
      <Dialog
        title={`Supprimer les données ${label} ?`}
        isOpen={isDeleting}
        onClose={() => setIsDeleting(false)}
      >
        <Notice tone="caution">
          Toutes les mesures importées de cette source seront effacées de votre compte. Vos saisies
          et les autres sources restent. Il faudra réimporter un fichier pour les retrouver.
        </Notice>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setIsDeleting(false)}>
            Annuler
          </Button>
          <Button variant="danger" disabled={isPending} onClick={() => void remove()}>
            Supprimer définitivement
          </Button>
        </div>
      </Dialog>
    </>
  );
}
