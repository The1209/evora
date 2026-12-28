'use client';

import { addDays } from '@health/analytics';
import { entryTitle, KINDS, THEMES, type PersonalEntry } from '@health/evolution';
import {
  Button,
  buttonClass,
  Card,
  CardHeader,
  cn,
  Dialog,
  EmptyState,
  Switch,
  TextArea,
  TextField,
  useToast,
} from '@health/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AssistantChat } from '@/components/assistant-chat';
import { EntryForm } from '@/components/entry-form';
import { PageHeader } from '@/components/page-header';
import { useJournal, useSaveEntry } from '@/components/use-journal';
import { deleteEntry, newNote } from '@/data/journal';
import { useHealth } from '@/data/provider';
import { formatDay } from '@/lib/format';

function Notes({ entry }: { entry: PersonalEntry }) {
  const { format } = useHealth();
  const save = useSaveEntry();
  const [text, setText] = useState('');
  return (
    <Card>
      <CardHeader title={KINDS[entry.kind].notesLabel} />
      {entry.notes.length > 0 && (
        <ol className="mb-5 space-y-4">
          {entry.notes.map((note) => (
            <li
              key={note.id}
              className={cn(
                'border-l-2 pl-4',
                note.author === 'assistant' ? 'border-line' : 'border-forest',
              )}
            >
              <p className="mb-1 flex items-center justify-between gap-3 text-xs text-muted">
                <span>
                  {note.author === 'assistant' ? 'Assistant (IA)' : 'Vous'},{' '}
                  {format.dateTime(note.at)}
                </span>
                <button
                  type="button"
                  className="min-h-6 font-semibold hover:underline"
                  onClick={() =>
                    void save(
                      { ...entry, notes: entry.notes.filter(({ id }) => id !== note.id) },
                      'Ajout supprimé',
                    )
                  }
                >
                  Supprimer
                </button>
              </p>
              <p className="text-sm break-words whitespace-pre-line">{note.text}</p>
            </li>
          ))}
        </ol>
      )}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          void save({ ...entry, notes: [...entry.notes, newNote('me', text.trim())] }).then(
            (isSaved) => isSaved && setText(''),
          );
        }}
      >
        <TextArea
          label="Ajouter une suite"
          rows={2}
          className="min-h-16"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex justify-end max-sm:*:flex-1">
          <Button type="submit" size="sm" variant="secondary">
            Ajouter
          </Button>
        </div>
      </form>
    </Card>
  );
}

const OPEN_LABELS: Partial<Record<PersonalEntry['kind'], string>> = {
  situation: 'Situation apaisée',
  decision: 'Décision prise',
  experience: 'Expérience vécue',
  capacity: 'Mettre en pause',
  card: 'Archiver la fiche',
  memory: 'Ce n’est plus vrai',
};

export function EntryView({ id }: { id: string }) {
  const { health } = useHealth();
  const router = useRouter();
  const toast = useToast();
  const save = useSaveEntry();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const entry = useJournal().find((item) => item.id === id);
  if (!entry) {
    return (
      <>
        <PageHeader title="Écrit introuvable" back={{ href: '/memoire', label: 'Ma mémoire' }} />
        <Card>
          <EmptyState
            title="Cet écrit n’existe pas ou a été supprimé"
            action={
              <Link href="/memoire" className={buttonClass({ variant: 'secondary' })}>
                Voir mes écrits
              </Link>
            }
          />
        </Card>
      </>
    );
  }
  const spec = KINDS[entry.kind];
  const filled = spec.fields.filter(({ key }) => entry.fields[key]);
  const closing = OPEN_LABELS[entry.kind];
  return (
    <>
      <PageHeader
        title={entryTitle(entry)}
        description={`${spec.label}, ${formatDay.medium(entry.date)}, ${THEMES[entry.theme]}`}
        back={{ href: '/memoire', label: 'Ma mémoire' }}
      />
      <div className="grid items-start gap-x-10 gap-y-8 @4xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-8">
          <Card>
            <p className="max-w-prose break-words whitespace-pre-line">
              {entry.text || 'Rien d’écrit pour le moment.'}
            </p>
            {filled.length > 0 && (
              <dl className="mt-5 space-y-4 border-t border-line pt-4">
                {filled.map(({ key, label }) => (
                  <div key={key}>
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="max-w-prose break-words whitespace-pre-line">
                      {entry.fields[key]}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
                Modifier ou approfondir
              </Button>
              <Button variant="danger" size="sm" onClick={() => setIsDeleting(true)}>
                Supprimer
              </Button>
            </div>
          </Card>
          <Notes entry={entry} />
        </div>
        <div className="min-w-0 space-y-8">
          <AssistantChat entry={entry} />
          <Card>
            <CardHeader title="Dans le temps" />
            {closing && (
              <Switch
                label={closing}
                checked={!entry.isOpen}
                onChange={(isClosed) => void save({ ...entry, isOpen: !isClosed })}
              />
            )}
            <div className="mt-3">
              <TextField
                label="Y revenir le"
                type="date"
                min={addDays(health.today, 1)}
                value={entry.reviewOn ?? ''}
                hint="Le tableau de bord vous le rappellera."
                onChange={(event) =>
                  void save({ ...entry, reviewOn: event.target.value || null }, 'Rappel mis à jour')
                }
              />
            </div>
          </Card>
        </div>
      </div>
      <Dialog title={spec.label} isOpen={isEditing} onClose={() => setIsEditing(false)}>
        <EntryForm entry={entry} onDone={() => setIsEditing(false)} />
      </Dialog>
      <Dialog
        title="Supprimer cet écrit ?"
        isOpen={isDeleting}
        onClose={() => setIsDeleting(false)}
      >
        <p className="text-sm">
          Il disparaîtra avec ses ajouts et les souvenirs que l’IA en a tirés. Cette action est
          irréversible.
        </p>
        <div className="mt-6 flex justify-end gap-2 max-sm:*:flex-1">
          <Button variant="secondary" onClick={() => setIsDeleting(false)}>
            Annuler
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (await deleteEntry(entry.id)) {
                toast('Écrit supprimé');
                router.replace('/memoire');
              } else toast('Non supprimé : le service ne répond pas.');
            }}
          >
            Supprimer
          </Button>
        </div>
      </Dialog>
    </>
  );
}
