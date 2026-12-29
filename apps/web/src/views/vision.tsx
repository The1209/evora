'use client';

import { HORIZONS, versionsOf } from '@health/evolution';
import { Card, CardHeader, Disclosure, MoreDetails } from '@health/ui';
import Link from 'next/link';
import { EntryList, entryHref, NewEntryButton } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useJournal } from '@/components/use-journal';
import { newEntry } from '@/data/journal';
import { useHealth } from '@/data/provider';
import { formatDay } from '@/lib/format';
import { QuestionList } from './self';

export function VisionView() {
  const { health } = useHealth();
  const entries = useJournal();
  return (
    <>
      <PageHeader
        title="Ma vision"
        description="Quelle personne est-ce que je souhaite devenir ? Réécrivez-la quand elle change : les versions précédentes restent."
      />
      <div className="grid items-start gap-x-10 gap-y-8 @2xl:grid-cols-2">
        {HORIZONS.map(({ value, label }) => {
          const [current, ...older] = versionsOf(entries, 'vision', value);
          return (
            <Card key={value}>
              <CardHeader
                title={label}
                description={current && `Écrite le ${formatDay.medium(current.date)}`}
              />
              {current && (
                <Link
                  href={entryHref(current.id)}
                  className="mb-4 line-clamp-5 break-words whitespace-pre-line hover:underline"
                >
                  {current.text}
                </Link>
              )}
              <NewEntryButton
                label={current ? 'Réécrire' : 'Écrire'}
                title={label}
                variant="secondary"
                size="sm"
                create={() =>
                  newEntry('vision', 'meaning', health.today, {
                    title: label,
                    text: current?.text ?? '',
                    fields: { ...current?.fields, key: value },
                  })
                }
              />
              {older.length > 0 && (
                <MoreDetails title="Versions précédentes">
                  <EntryList entries={older} />
                </MoreDetails>
              )}
            </Card>
          );
        })}
      </div>
      <Disclosure title="Questions de sens" description="Réussite, bonheur, liberté, transmission">
        <Card>
          <QuestionList theme="meaning" />
        </Card>
      </Disclosure>
    </>
  );
}
