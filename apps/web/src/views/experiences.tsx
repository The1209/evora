'use client';

import { Card, CardHeader, EmptyState } from '@health/ui';
import { EntryList, NewEntryButton } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useJournal } from '@/components/use-journal';
import { newEntry } from '@/data/journal';
import { useHealth } from '@/data/provider';

export function ExperiencesView() {
  const { health } = useHealth();
  const experiences = useJournal().filter(({ kind }) => kind === 'experience');
  const lived = experiences.filter(({ isOpen }) => !isOpen);
  const wished = experiences.filter(({ isOpen }) => isOpen);
  return (
    <>
      <PageHeader title="Expériences" photo="home">
        <NewEntryButton
          label="Raconter une expérience"
          title="Une expérience vécue"
          create={() => newEntry('experience', 'meaning', health.today, { isOpen: false })}
        />
        <NewEntryButton
          label="Ajouter une envie"
          title="Une expérience à vivre"
          variant="secondary"
          create={() => newEntry('experience', 'meaning', health.today)}
        />
      </PageHeader>
      <div className="grid items-start gap-x-10 gap-y-8 @2xl:grid-cols-2">
        <Card>
          <CardHeader title="Vécues" />
          {lived.length ? (
            <EntryList entries={lived} />
          ) : (
            <EmptyState title="Rien de raconté encore">
              Un voyage, une rencontre, un défi : ce que vous en retenez compte plus que la date.
            </EmptyState>
          )}
        </Card>
        <Card>
          <CardHeader title="À vivre" />
          {wished.length ? (
            <EntryList entries={wished} />
          ) : (
            <EmptyState title="Aucune envie notée" />
          )}
        </Card>
      </div>
    </>
  );
}
