'use client';

import { questionOfTheDay, type PersonalEntry } from '@health/evolution';
import { Card, CardHeader, EmptyState, RatingField } from '@health/ui';
import { useState } from 'react';
import { EntryForm } from '@/components/entry-form';
import { EntryList, NewEntryButton } from '@/components/entry-list';
import { FeelingChart } from '@/components/feeling-chart';
import { PageHeader } from '@/components/page-header';
import { useJournal } from '@/components/use-journal';
import type { Feeling } from '@/data/health';
import { newEntry } from '@/data/journal';
import { updateEntries, useHealth } from '@/data/provider';

const EMPTY_FEELING: Feeling = {
  energy: null,
  fatigue: null,
  motivation: null,
  soreness: null,
  stress: null,
  mood: null,
};
const SCALES = [
  { key: 'mood', label: 'Humeur', low: 'Très basse', high: 'Très bonne' },
  { key: 'energy', label: 'Énergie', low: 'Très faible', high: 'Excellente' },
  { key: 'stress', label: 'Stress', low: 'Aucun', high: 'Très élevé' },
] as const;

/** Trois touches suffisent, et aucune n'est obligatoire. */
export function FeelingCard() {
  const { health, entries } = useHealth();
  const feeling = entries.feelings[health.today] ?? EMPTY_FEELING;
  return (
    <Card>
      <CardHeader title="Mon ressenti" description="Aujourd’hui, si vous le souhaitez" />
      <div className="grid gap-4 @md:grid-cols-3 @2xl:grid-cols-1">
        {SCALES.map(({ key, ...scale }) => (
          <RatingField
            key={key}
            {...scale}
            value={feeling[key]}
            onChange={(value) =>
              updateEntries((current) => ({
                feelings: {
                  ...current.feelings,
                  [health.today]: {
                    ...EMPTY_FEELING,
                    ...current.feelings[health.today],
                    [key]: value,
                  },
                },
              }))
            }
          />
        ))}
      </div>
    </Card>
  );
}

export function QuestionCard() {
  const { health } = useHealth();
  const question = questionOfTheDay(health.today);
  const answers = useJournal().filter(
    ({ kind, fields }) => kind === 'answer' && fields.key === question.id,
  );
  return (
    <Card>
      <CardHeader title="Question du jour" />
      <p className="mb-4">{question.text.replace(/ \?/g, '\u00a0?')}</p>
      <NewEntryButton
        label={answers.length ? 'Répondre à nouveau' : 'Répondre'}
        title={question.text}
        variant="secondary"
        size="sm"
        create={() =>
          newEntry('answer', question.theme, health.today, {
            title: question.text,
            fields: { key: question.id },
          })
        }
      />
    </Card>
  );
}

function QuickPage() {
  const { health } = useHealth();
  // Une nouvelle page vierge remplace celle qui vient d'être enregistrée.
  const [draft, setDraft] = useState<PersonalEntry>(() =>
    newEntry('journal', 'emotions', health.today),
  );
  return (
    <Card>
      <EntryForm
        key={draft.id}
        entry={draft}
        onDone={() => setDraft(newEntry('journal', 'emotions', health.today))}
      />
    </Card>
  );
}

export function JournalView() {
  const pages = useJournal().filter(({ kind }) => kind === 'journal');
  return (
    <>
      <PageHeader
        title="Journal"
        description="Une phrase ou une page. Personne d’autre ne la lit, pas même l’assistant sans votre accord."
      />
      <div className="grid items-start gap-x-10 gap-y-8 @4xl:grid-cols-[minmax(0,1fr)_380px]">
        <QuickPage />
        <div className="space-y-8">
          <FeelingCard />
          <QuestionCard />
        </div>
      </div>
      <FeelingChart />
      <Card>
        <CardHeader title="Pages précédentes" />
        {pages.length ? (
          <EntryList entries={pages} />
        ) : (
          <EmptyState title="Votre journal commence ici" />
        )}
      </Card>
    </>
  );
}
