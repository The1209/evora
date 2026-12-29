'use client';

import { HISTORY_QUESTIONS } from '@health/evolution';
import { Button, Card, CardHeader, EmptyState, Notice } from '@health/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AssistantUnavailable } from '@/components/assistant-chat';
import { EntryForm } from '@/components/entry-form';
import { entryHref, EntryList, NewEntryButton } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useAssistant, useJournal, useSaveEntry } from '@/components/use-journal';
import { askAssistant } from '@/data/assistant';
import { newEntry } from '@/data/journal';
import { useHealth } from '@/data/provider';

export function CompanionView() {
  const { health, settings } = useHealth();
  const router = useRouter();
  const state = useAssistant();
  const save = useSaveEntry();
  const entries = useJournal();
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Un échange s'adresse à l'assistant : il lui est donc partagé dès le départ.
  const [draft] = useState(() => newEntry('dialogue', 'self', health.today, { isShared: true }));
  const dialogues = entries.filter(({ kind }) => kind === 'dialogue');
  const memories = entries.filter(({ kind }) => kind === 'memory');
  const shared = entries.filter(
    ({ kind, isShared }) => isShared && kind !== 'dialogue' && kind !== 'memory',
  ).length;
  const isReady = state !== 'loading' && state.status === 'ready';

  const askHistory = async (question: string) => {
    setIsAsking(true);
    setError(null);
    const entry = newEntry('dialogue', 'self', health.today, {
      title: question,
      text: question,
      isShared: true,
    });
    if (await save(entry, 'Question enregistrée')) {
      const { error: failure } = await askAssistant(entry, 'evolution', '');
      if (!failure) return router.push(entryHref(entry.id));
      setError(failure);
    }
    setIsAsking(false);
  };

  return (
    <>
      <PageHeader
        title="Partenaire de réflexion"
        description="Il questionne et contredit, sans décider à votre place."
      />
      <AssistantUnavailable state={state} />
      <div className="grid items-start gap-x-10 gap-y-8 @4xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader title="Commencer un échange" />
          <EntryForm
            entry={draft}
            submitLabel="Continuer"
            onDone={({ id }) => router.push(entryHref(id))}
          />
        </Card>
        <Card>
          <CardHeader
            title="Interroger mon histoire"
            description={
              shared
                ? shared > 1
                  ? `À partir de vos ${shared} écrits partagés`
                  : 'À partir de votre écrit partagé'
                : 'Partagez d’abord un écrit depuis sa page'
            }
          />
          <ul className="space-y-2">
            {HISTORY_QUESTIONS.map((question) => (
              <li key={question}>
                <Button
                  variant="secondary"
                  className="h-auto min-h-10 w-full justify-start py-2 text-left whitespace-normal"
                  disabled={!isReady || !shared || isAsking}
                  onClick={() => void askHistory(question)}
                >
                  {question}
                </Button>
              </li>
            ))}
          </ul>
          <p role="status" className="mt-3 text-sm text-muted">
            {isAsking && 'L’assistant relit vos écrits partagés.'}
          </p>
          {error && <Notice tone="caution">{error}</Notice>}
        </Card>
      </div>
      <Card>
        <CardHeader
          title="Ce que l’assistant retient de vous"
          description={
            settings.isMemoryActive
              ? 'Vos propres phrases, qu’elle ressort quand un sujet revient. Corrigez ou effacez ce que vous voulez.'
              : 'La mémoire automatique est coupée dans les paramètres. Vous pouvez encore ajouter un souvenir.'
          }
          action={
            <NewEntryButton
              label="Ajouter"
              title="Un nouveau souvenir"
              variant="secondary"
              size="sm"
              create={() => newEntry('memory', 'self', health.today, { isShared: true })}
            />
          }
        />
        {memories.length ? (
          <EntryList entries={memories} />
        ) : (
          <EmptyState title="Rien de retenu pour le moment">
            Après une réponse, l’assistant garde ici les objectifs, valeurs, peurs ou décisions que
            vous avez exprimés.
          </EmptyState>
        )}
      </Card>
      <Card>
        <CardHeader title="Échanges précédents" />
        {dialogues.length ? (
          <EntryList entries={dialogues} />
        ) : (
          <EmptyState title="Aucun échange" />
        )}
      </Card>
    </>
  );
}
