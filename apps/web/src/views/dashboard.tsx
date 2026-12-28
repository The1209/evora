'use client';

import { dueEntries, entryTitle, newestFirst, type PersonalEntry } from '@health/evolution';
import { Card, CardHeader } from '@health/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BriefingCard } from '@/components/briefing-card';
import { ConnectCard } from '@/components/connect-card';
import { entryHref, EntryRow } from '@/components/entry-list';
import { GoalSummary } from '@/components/goal-summary';
import { HealthOverview } from '@/components/health-overview';
import { MonthReviewCard } from '@/components/month-review';
import { PageTitle } from '@/components/page-header';
import { PagePhoto } from '@/components/page-photo';
import { useJournal } from '@/components/use-journal';
import { useHealth } from '@/data/provider';
import { evaluateGoal } from '@/features/goals';
import { formatDay, greeting } from '@/lib/format';
import { QuestionCard } from './journal';

const ACTIONS = [
  { href: '/journal', label: 'Écrire dans mon journal' },
  { href: '/reflexions', label: 'Réfléchir à une situation' },
];

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex shrink-0 items-center text-sm text-forest hover:underline pointer-coarse:min-h-11"
    >
      {children}
    </Link>
  );
}

function Block({
  title,
  href,
  link,
  entries,
}: {
  title: string;
  href: string;
  link: string;
  entries: PersonalEntry[];
}) {
  return (
    <Card>
      <CardHeader title={title} action={<MoreLink href={href}>{link}</MoreLink>} />
      <ul className="divide-y divide-line">
        {entries.slice(0, 3).map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </ul>
    </Card>
  );
}

/**
 * Vue d'ensemble. Un bloc n'apparaît que s'il a quelque chose à dire, et aucun score ne résume une vie.
 */
export function DashboardView() {
  const { health } = useHealth();
  const { today, profile } = health;
  const entries = useJournal();
  const open = (kind: PersonalEntry['kind']) =>
    entries.filter((entry) => entry.kind === kind && entry.isOpen);
  const due = dueEntries(entries, today);
  const cards = due.filter(({ kind }) => kind === 'card').length;
  const reminders = due.filter(({ kind }) => kind !== 'card');
  const thinking = [...open('situation'), ...open('decision')].sort(newestFirst);
  const experiences = entries.filter(({ kind, isOpen }) => kind === 'experience' && !isOpen);
  const vision = entries.find(({ kind }) => kind === 'vision');
  const capacities = open('capacity');
  return (
    <>
      <header>
        <PageTitle
          title={`${greeting(new Date(), profile.timeZone)} ${profile.firstName}`}
          description={formatDay.long(today)}
        />
        <PagePhoto photo="home" />
        {vision && (
          <Link href={entryHref(vision.id)} className="mt-4 block hover:underline">
            <span className="text-sm text-muted">{vision.title}, je souhaite</span>
            <span className="line-clamp-2 break-words">{vision.text}</span>
          </Link>
        )}
        <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
          {ACTIONS.map(({ href, label }) => (
            <Link key={href} href={href} className="text-forest underline underline-offset-4">
              {label}
            </Link>
          ))}
        </p>
      </header>

      {(cards > 0 || reminders.length > 0) && (
        <Card>
          <CardHeader title="À revoir aujourd’hui" />
          <ul className="space-y-1">
            {cards > 0 && (
              <li>
                <ReminderLink href="/apprentissage">
                  {cards > 1 ? `${cards} fiches à réviser` : 'Une fiche à réviser'}
                </ReminderLink>
              </li>
            )}
            {reminders.slice(0, 4).map((entry) => (
              <li key={entry.id}>
                <ReminderLink href={entryHref(entry.id)}>{entryTitle(entry)}</ReminderLink>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {health.connections.length ? <BriefingCard /> : <ConnectCard />}

      <MonthReviewCard />

      {health.connections.length > 0 && <HealthOverview />}

      <div className="grid items-start gap-x-10 gap-y-8 @2xl:grid-cols-2">
        {thinking.length > 0 && (
          <Block title="Mes réflexions" href="/reflexions" link="Tout voir" entries={thinking} />
        )}
        {capacities.length > 0 && (
          <Block
            title="Ce que je travaille"
            href="/capacites"
            link="Mes capacités"
            entries={capacities}
          />
        )}
        {experiences.length > 0 && (
          <Block
            title="Mes expériences"
            href="/experiences"
            link="Tout voir"
            entries={experiences}
          />
        )}
        {health.goals.length > 0 && <GoalsCard />}
        <QuestionCard />
      </div>
    </>
  );
}

function ReminderLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-control px-2 hover:bg-canvas"
    >
      <span className="min-w-0 break-words">{children}</span>
      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

function GoalsCard() {
  const { health, format } = useHealth();
  return (
    <Card>
      <CardHeader title="Objectifs" action={<MoreLink href="/objectifs">Gérer</MoreLink>} />
      <div className="space-y-4">
        {health.goals.slice(0, 3).map((goal) => (
          <GoalSummary
            key={goal.id}
            goal={goal}
            status={evaluateGoal(health, goal)}
            format={format}
          />
        ))}
      </div>
    </Card>
  );
}
