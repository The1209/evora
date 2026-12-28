'use client';

import { dueEntries, entryTitle, newestFirst, type PersonalEntry } from '@health/evolution';
import { buttonClass, Card, CardHeader, EmptyState } from '@health/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BriefingCard } from '@/components/briefing-card';
import { ConnectCard } from '@/components/connect-card';
import { entryHref, EntryRow } from '@/components/entry-list';
import { GoalSummary } from '@/components/goal-summary';
import { HeaderActions } from '@/components/page-header';
import { PhotoBanner } from '@/components/photo-banner';
import { useJournal } from '@/components/use-journal';
import { useHealth } from '@/data/provider';
import { evaluateGoal } from '@/features/goals';
import { formatDay, greeting } from '@/lib/format';
import { FeelingCard, QuestionCard } from './journal';

const ACTIONS = [
  { href: '/journal', label: 'Écrire dans mon journal' },
  { href: '/reflexions', label: 'Réfléchir à une situation' },
];

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="shrink-0 text-sm font-semibold text-forest hover:underline">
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
      <PhotoBanner photo="home">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-white">{formatDay.long(today)}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {greeting(new Date(), profile.timeZone)} {profile.firstName}
            </h1>
          </div>
          <HeaderActions isOnDark />
        </div>
        <div className="mt-8">
          {vision ? (
            <Link href={entryHref(vision.id)} className="block max-w-2xl hover:underline">
              <span className="text-sm text-white">{vision.title}, je souhaite</span>
              <span className="mt-1 line-clamp-2 text-xl font-semibold break-words sm:text-2xl">
                {vision.text}
              </span>
            </Link>
          ) : (
            <p className="max-w-2xl text-xl font-semibold sm:text-2xl">
              Qui êtes-vous aujourd’hui, et qui souhaitez-vous devenir ?
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {ACTIONS.map(({ href, label }) => (
              <Link key={href} href={href} className={buttonClass({ variant: 'secondary' })}>
                {label}
              </Link>
            ))}
          </div>
        </div>
      </PhotoBanner>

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

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <FeelingCard />
        <QuestionCard />
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2">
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
      </div>

      {entries.length === 0 && (
        <Card>
          <EmptyState
            title="Commencez où vous voulez"
            action={
              <Link href="/connaissance" className={buttonClass({ variant: 'secondary' })}>
                Explorer les questions
              </Link>
            }
          >
            Une page de journal, une question, une envie : rien n’est obligatoire, et vos écrits
            apparaîtront ici.
          </EmptyState>
        </Card>
      )}
    </>
  );
}

function ReminderLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-mx-2 flex min-h-10 items-center justify-between gap-3 rounded-control px-2 hover:bg-canvas"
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
