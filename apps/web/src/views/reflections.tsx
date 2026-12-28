'use client';

import { addDays } from '@health/analytics';
import type { PersonalEntry } from '@health/evolution';
import { Card, CardHeader, Disclosure, EmptyState, SegmentedControl } from '@health/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { EntryList, entryHref, NewEntryButton } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useJournal } from '@/components/use-journal';
import { newEntry } from '@/data/journal';
import { useHealth } from '@/data/provider';

const TABS = {
  situation: {
    label: 'Situations',
    title: 'En cours',
    action: 'Nouvelle réflexion',
    closed: 'Situations apaisées',
    empty: 'Aucune réflexion en cours',
    hint: 'Une relation difficile, un doute, une pression : racontez, puis revenez-y quand vous voulez.',
  },
  decision: {
    label: 'Décisions',
    title: 'À prendre',
    action: 'Nouvelle décision',
    closed: 'Décisions prises',
    empty: 'Aucune décision en attente',
    hint: 'Notez vos options et ce que vous attendez. Vous comparerez plus tard avec ce qui est arrivé.',
  },
} as const;

export function ReflectionsView() {
  const { health } = useHealth();
  const router = useRouter();
  const [kind, setKind] = useState<keyof typeof TABS>('situation');
  const entries = useJournal().filter((entry) => entry.kind === kind);
  const tab = TABS[kind];
  const open = entries.filter(({ isOpen }) => isOpen);
  const closed = entries.filter(({ isOpen }) => !isOpen);
  const create = (): PersonalEntry =>
    newEntry(kind, 'self', health.today, {
      // Une décision se juge mieux avec du recul : un rappel est proposé d'office, et modifiable.
      reviewOn: kind === 'decision' ? addDays(health.today, 90) : null,
    });
  return (
    <>
      <PageHeader title="Mes réflexions">
        <SegmentedControl
          label="Type de réflexion"
          value={kind}
          options={(Object.keys(TABS) as (keyof typeof TABS)[]).map((value) => ({
            value,
            label: TABS[value].label,
          }))}
          onChange={setKind}
        />
        <NewEntryButton
          key={kind}
          label={tab.action}
          title={tab.action}
          create={create}
          onDone={({ id }) => router.push(entryHref(id))}
        />
      </PageHeader>
      <Card>
        <CardHeader title={tab.title} />
        {open.length ? (
          <EntryList key={kind} entries={open} />
        ) : (
          <EmptyState title={tab.empty}>{tab.hint}</EmptyState>
        )}
      </Card>
      {closed.length > 0 && (
        <Disclosure title={tab.closed} description="Pour relire le chemin parcouru">
          <Card>
            <EntryList entries={closed} />
          </Card>
        </Disclosure>
      )}
    </>
  );
}
