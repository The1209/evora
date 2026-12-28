'use client';

import { entryTitle, evolutionReport, KINDS, type EntryKind } from '@health/evolution';
import { Button, Card, CardHeader, EmptyState, SegmentedControl } from '@health/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { addDays } from '@health/analytics';
import { useHealth } from '@/data/provider';
import { calendarPeriod } from '@/features/reports';
import { formatDay } from '@/lib/format';
import { EntryList, entryHref } from './entry-list';
import { useJournal } from './use-journal';

const PERIODS = [
  { value: 'day', label: 'Jour' },
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
  { value: 'year', label: 'Année' },
] as const;
type Period = (typeof PERIODS)[number]['value'];

/** Relecture d'une période : vos mots, sans note ni jugement. */
export function EvolutionReport() {
  const { health } = useHealth();
  const entries = useJournal();
  const [period, setPeriod] = useState<Period>('month');
  const [offset, setOffset] = useState(0);
  const day = addDays(health.today, offset);
  const { from, to } =
    period === 'day' ? { from: day, to: day } : calendarPeriod(period, health.today, offset);
  const report = evolutionReport(entries, from, to);
  const counts = Object.entries(report.counts) as [EntryKind, number][];
  const quotes = [
    { title: 'Ce que j’ai appris', items: report.lessons },
    { title: 'Mes progrès, en exemples', items: report.observations },
  ].filter(({ items }) => items.length);
  const lists = [
    { title: 'Décisions prises', items: report.decisions },
    { title: 'Situations apaisées', items: report.closed },
    { title: 'Expériences vécues', items: report.experiences },
  ].filter(({ items }) => items.length);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          label="Durée de la relecture"
          value={period}
          options={[...PERIODS]}
          onChange={(value) => {
            setPeriod(value);
            setOffset(0);
          }}
        />
        <div className="flex">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Période précédente"
            onClick={() => setOffset(offset - 1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Période suivante"
            disabled={offset === 0}
            onClick={() => setOffset(offset + 1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Button>
        </div>
      </div>
      <Card>
        <CardHeader
          title={
            from === to
              ? formatDay.medium(from)
              : `Du ${formatDay.medium(from)} au ${formatDay.medium(to)}`
          }
        />
        {counts.length || quotes.length ? (
          <p>
            {counts
              .map(([kind, count]) =>
                `${count} ${count > 1 ? KINDS[kind].plural : KINDS[kind].label}`.toLowerCase(),
              )
              .join(', ')}
          </p>
        ) : (
          <EmptyState title="Rien d’écrit sur cette période">
            Un silence n’est pas un manque : écrivez quand cela vous est utile.
          </EmptyState>
        )}
      </Card>
      {quotes.map(({ title, items }) => (
        <Card key={title}>
          <CardHeader title={title} />
          <ul className="space-y-4">
            {items.map(({ entry, text }, index) => (
              <li key={`${entry.id}-${index}`}>
                <p className="max-w-prose break-words whitespace-pre-line">{text}</p>
                <Link
                  href={entryHref(entry.id)}
                  className="text-sm font-semibold text-forest hover:underline"
                >
                  {entryTitle(entry)}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {lists.map(({ title, items }) => (
          <Card key={title}>
            <CardHeader title={title} />
            <EntryList entries={items} />
          </Card>
        ))}
      </div>
    </div>
  );
}
