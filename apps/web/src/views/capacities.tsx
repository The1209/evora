'use client';

import { CAPACITIES, epochDay } from '@health/evolution';
import { buttonClass, Card, CardHeader, Disclosure, EmptyState, MoreDetails } from '@health/ui';
import Link from 'next/link';
import { entryHref, EntryList, NewEntryButton } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useJournal } from '@/components/use-journal';
import { newEntry } from '@/data/journal';
import { useHealth } from '@/data/provider';
import { formatDay } from '@/lib/format';

export function CapacitiesView() {
  const { health } = useHealth();
  const mine = useJournal().filter(
    ({ kind, theme }) => kind === 'capacity' && theme !== 'learning',
  );
  const open = mine.filter(({ isOpen }) => isOpen);
  const paused = mine.filter(({ isOpen }) => !isOpen);
  const others = CAPACITIES.filter(({ id }) => !mine.some(({ fields }) => fields.key === id));
  return (
    <>
      <PageHeader
        title="Mes capacités"
        description="Choisissez-en une ou deux. La progression se lit dans vos exemples, pas dans un score."
      />
      {open.length ? (
        <div className="grid items-start gap-x-10 gap-y-8 @2xl:grid-cols-2">
          {open.map((entry) => {
            const capacity = CAPACITIES.find(({ id }) => id === entry.fields.key);
            const mineOnly = entry.notes.filter(({ author }) => author === 'me');
            // Un exercice différent chaque semaine, sans rien à cocher.
            const exercise =
              capacity?.exercises[
                Math.floor(epochDay(health.today) / 7) % capacity.exercises.length
              ];
            return (
              <Card key={entry.id}>
                <CardHeader
                  title={entry.title}
                  description={
                    mineOnly.length
                      ? `${mineOnly.length} ${mineOnly.length > 1 ? 'observations' : 'observation'}, la dernière le ${formatDay.medium(mineOnly.at(-1)!.at.slice(0, 10))}`
                      : 'Pas encore d’observation'
                  }
                />
                {exercise && (
                  <p>
                    <span className="block text-sm text-muted">Cette semaine</span>
                    {exercise}
                  </p>
                )}
                <Link
                  href={entryHref(entry.id)}
                  className={buttonClass({ variant: 'secondary', size: 'sm' }, 'mt-4')}
                >
                  Noter un exemple concret
                </Link>
                {capacity && (
                  <MoreDetails title="Autres exercices">
                    <ul className="space-y-2 text-sm">
                      {capacity.exercises
                        .filter((item) => item !== exercise)
                        .map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                    </ul>
                  </MoreDetails>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState title="Aucune capacité en cours">
            Choisissez ci-dessous ce que vous avez envie de travailler.
          </EmptyState>
        </Card>
      )}
      <Card>
        <CardHeader title="Choisir une capacité" />
        <ul className="flex flex-wrap gap-2">
          {others.map(({ id, label }) => (
            <li key={id}>
              <NewEntryButton
                label={label}
                title={label}
                variant="secondary"
                size="sm"
                create={() =>
                  newEntry('capacity', 'self', health.today, { title: label, fields: { key: id } })
                }
              />
            </li>
          ))}
          <li>
            <NewEntryButton
              label="Autre"
              title="Une capacité à moi"
              variant="secondary"
              size="sm"
              create={() => newEntry('capacity', 'self', health.today)}
            />
          </li>
        </ul>
      </Card>
      {paused.length > 0 && (
        <Disclosure title="En pause">
          <Card>
            <EntryList entries={paused} />
          </Card>
        </Disclosure>
      )}
    </>
  );
}
