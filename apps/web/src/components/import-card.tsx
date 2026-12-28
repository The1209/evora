'use client';

import { ACCEPTED_FILES, readHealthFiles, type ImportOutcome } from '@health/imports';
import type { HealthRecord } from '@health/types';
import { Button, buttonClass, Card, CardHeader, cn, Notice, ProgressBar } from '@health/ui';
import { Upload } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type DragEvent } from 'react';
import { useHealth } from '@/data/provider';
import { saveImport } from '@/data/repository';
import { formatNumber, SOURCE_LABELS } from '@/lib/format';

const KIND_LABELS: Record<Exclude<HealthRecord['kind'], 'samples'>, [string, string]> = {
  daily: ['jour de suivi', 'jours de suivi'],
  night: ['nuit', 'nuits'],
  activity: ['séance', 'séances'],
  body: ['pesée', 'pesées'],
  nutrition: ['jour de nutrition', 'jours de nutrition'],
};

export function describeRecords(records: readonly HealthRecord[]): string {
  return Object.entries(KIND_LABELS)
    .flatMap(([kind, [one, many]]) => {
      const count = records.filter((record) => record.kind === kind).length;
      return count ? [`${formatNumber(count)} ${count > 1 ? many : one}`] : [];
    })
    .join(', ');
}

type State =
  | { step: 'idle' }
  | { step: 'reading' | 'saving'; ratio: number }
  | { step: 'done'; outcome: ImportOutcome }
  | { step: 'failed'; outcome: ImportOutcome; fileName: string };

export function ImportCard() {
  const { health } = useHealth();
  const [state, setState] = useState<State>({ step: 'idle' });
  const [isDragging, setIsDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const isBusy = state.step === 'reading' || state.step === 'saving';

  async function save(outcome: ImportOutcome, fileName: string) {
    setState({ step: 'saving', ratio: 0 });
    const isSaved = await saveImport(outcome.sources, fileName, (ratio) =>
      setState({ step: 'saving', ratio }),
    );
    setState(isSaved ? { step: 'done', outcome } : { step: 'failed', outcome, fileName });
  }

  async function start(list: FileList | null) {
    const files = [...(list ?? [])];
    if (!files.length || isBusy) return;
    setState({ step: 'reading', ratio: 0 });
    let shown = 0;
    const outcome = await readHealthFiles(files, {
      timeZone: health.profile.timeZone,
      onProgress: (ratio) => {
        // Un export volumineux compte des milliers de morceaux : un affichage par pour cent suffit.
        if (ratio - shown < 0.01) return;
        shown = ratio;
        setState({ step: 'reading', ratio });
      },
    });
    const folder = files[0]!.webkitRelativePath.split('/')[0];
    const others = files.length > 1 ? ` et ${files.length - 1} autres` : '';
    if (outcome.sources.length) {
      await save(outcome, (folder || `${files[0]!.name}${others}`).slice(0, 255));
    } else setState({ step: 'done', outcome });
  }

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    void start(event.dataTransfer.files);
  };

  return (
    <Card>
      <CardHeader
        title="Importer vos fichiers"
        description="Archives Garmin, Apple Santé ou Strava, séances FIT, GPX ou TCX, pesées RENPHO en CSV"
      />
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={drop}
        className={cn(
          'flex flex-col items-center gap-3 rounded-control border border-dashed border-control px-4 py-8 text-center',
          isDragging && 'bg-sage-soft',
        )}
      >
        <Upload className="size-6 text-forest" strokeWidth={1.75} aria-hidden />
        <p className="text-sm">Déposez vos fichiers ici, sans les décompresser, ou :</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button disabled={isBusy} onClick={() => fileInput.current?.click()}>
            Choisir des fichiers
          </Button>
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => folderInput.current?.click()}
          >
            Choisir un dossier
          </Button>
        </div>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          accept={ACCEPTED_FILES}
          aria-label="Fichiers à importer"
          onChange={(event) => {
            void start(event.target.files);
          }}
          onClick={(event) => (event.currentTarget.value = '')}
        />
        <input
          ref={(element) => {
            folderInput.current = element;
            // Attribut absent des types de React, mais compris par tous les navigateurs actuels.
            element?.setAttribute('webkitdirectory', '');
          }}
          type="file"
          hidden
          aria-label="Dossier à importer"
          onChange={(event) => {
            void start(event.target.files);
          }}
          onClick={(event) => (event.currentTarget.value = '')}
        />
      </div>

      <div role="status" className="mt-4 empty:hidden">
        {isBusy && (
          <div className="space-y-2 text-sm">
            <p>
              {state.step === 'reading' ? 'Lecture sur votre appareil' : 'Enregistrement'} :{' '}
              {formatNumber(state.ratio * 100)} %. Gardez cette page ouverte.
            </p>
            <ProgressBar value={state.ratio * 100} label="Progression de l’import" />
          </div>
        )}
        {state.step === 'done' && <Outcome outcome={state.outcome} />}
        {state.step === 'failed' && (
          <Notice tone="danger" title="L’enregistrement s’est interrompu">
            <p className="mb-3">
              Vos fichiers sont lus mais pas entièrement enregistrés. Réessayer ne crée aucun
              doublon.
            </p>
            <Button size="sm" onClick={() => void save(state.outcome, state.fileName)}>
              Réessayer
            </Button>
          </Notice>
        )}
      </div>
      <p className="mt-4 text-xs text-muted">
        Les fichiers sont lus dans votre navigateur. Seules les mesures sont enregistrées dans votre
        compte, sans vos positions GPS réelles.
      </p>
    </Card>
  );
}

function Outcome({ outcome: { sources, unreadable } }: { outcome: ImportOutcome }) {
  return (
    <div className="space-y-3">
      {sources.length > 0 ? (
        <Notice title="Import terminé">
          <ul>
            {sources.map(({ source, records }) => (
              <li key={source}>
                {SOURCE_LABELS[source]} : {describeRecords(records)}
              </li>
            ))}
          </ul>
          <Link href="/" className={cn(buttonClass({ size: 'sm' }), 'mt-3')}>
            Voir le tableau de bord
          </Link>
        </Notice>
      ) : (
        <Notice tone="caution" title="Aucune mesure trouvée">
          Vérifiez que le fichier correspond à l’un des exports décrits plus bas.
        </Notice>
      )}
      {unreadable.length > 0 && (
        <Notice
          tone="caution"
          title={`${unreadable.length > 1 ? `${unreadable.length} fichiers non lus` : 'Un fichier non lu'}`}
        >
          {unreadable.slice(0, 5).join(', ')}
          {unreadable.length > 5 && '…'}
        </Notice>
      )}
    </div>
  );
}
