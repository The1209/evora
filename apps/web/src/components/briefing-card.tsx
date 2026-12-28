'use client';

import {
  ADVICE,
  BRIEFING_MIN,
  briefingDigest,
  briefingNews,
  briefingSentences,
  MOMENTS,
  momentAt,
  type BriefingFact,
} from '@health/evolution';
import { addDays, minutesOfDay } from '@health/analytics';
import { Badge, Button, buttonClass, Card, CardHeader, cn } from '@health/ui';
import Link from 'next/link';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { writeBriefing } from '@/data/assistant';
import { updateEntries, useHealth } from '@/data/provider';
import { buildBriefing } from '@/features/briefing';
import { useAssistant } from './use-journal';

function Fact({ fact, isNew }: { fact: BriefingFact; isNew: boolean }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-4 @md:block">
      <dt className="flex items-center gap-2 text-sm text-muted">
        {fact.label}
        {isNew && <Badge>Nouveau</Badge>}
      </dt>
      <dd className="mt-0.5 min-w-0 text-right break-words @md:text-left">
        {fact.value}
        {fact.comment && (
          <span
            className={cn(
              'block text-sm',
              fact.tone === 'watch' ? 'text-caution-ink' : 'text-muted',
            )}
          >
            {/* « (59 ms) » reste d'un seul tenant. */}
            {fact.comment.replace(/\(.*\)/, (usual) => usual.replaceAll(' ', '\u00a0'))}
          </span>
        )}
      </dd>
    </div>
  );
}

/**
 * Récapitulatif du moment. Il s'écrit seul à la première visite, puis seulement si de nouvelles mesures
 * sont arrivées. En attendant le modèle, ou sans lui, les phrases des règles sont affichées.
 */
export function BriefingCard() {
  const { health, entries, settings, format } = useHealth();
  const state = useAssistant();
  const [isWriting, setIsWriting] = useState(false);
  const attempted = useRef<string | null>(null);

  const { moment, isPreviousDay } = momentAt(
    minutesOfDay(new Date(), health.profile.timeZone) / 60,
  );
  const date = isPreviousDay ? addDays(health.today, -1) : health.today;
  const { facts, advice } = buildBriefing(health, entries, settings, format, date, moment);
  const digest = briefingDigest(facts);
  const saved = entries.briefings.find((item) => item.date === date && item.moment === moment);
  const isCurrent = saved?.digest === digest;
  const shared = briefingSentences(facts.filter(({ isShared }) => isShared));
  const canWrite =
    settings.isBriefingAutomatic &&
    state !== 'loading' &&
    state.status === 'ready' &&
    shared.length >= BRIEFING_MIN;

  const write = async () => {
    setIsWriting(true);
    const result = await writeBriefing(moment, shared);
    setIsWriting(false);
    // Un échec reste discret : les phrases des règles disent déjà l'essentiel.
    if (!result) return;
    updateEntries(({ briefings }) => ({
      briefings: [
        { date, moment, digest, ...result, news: briefingNews(briefings[0], date, moment, facts) },
      ],
    }));
  };
  const writeOnVisit = useEffectEvent(write);

  useEffect(() => {
    // Une rédaction par visite : noter un verre d'eau ne relance pas le modèle.
    const slot = `${date}-${moment}`;
    if (!canWrite || isCurrent || attempted.current === slot) return;
    attempted.current = slot;
    void writeOnVisit();
  }, [canWrite, isCurrent, date, moment]);

  if (!facts.length) {
    return (
      <Card>
        <CardHeader title={MOMENTS[moment]} />
        <p className="max-w-prose">
          {moment === 'morning'
            ? 'Votre nuit n’est pas encore arrivée. Le récapitulatif s’écrira ici dès qu’elle sera synchronisée ou importée.'
            : 'Aucune mesure pour aujourd’hui. Le récapitulatif s’écrira ici dès qu’une séance, un repas ou vos pas seront enregistrés.'}
        </p>
        <Link href="/sources" className={buttonClass({ variant: 'secondary', size: 'sm' }, 'mt-4')}>
          Voir mes sources
        </Link>
      </Card>
    );
  }

  const isByModel = saved?.model != null;
  return (
    <Card>
      <CardHeader
        title={MOMENTS[moment]}
        action={
          <Link
            href="/forme"
            className="flex shrink-0 items-center text-sm text-forest hover:underline pointer-coarse:min-h-11"
          >
            Ma forme
          </Link>
        }
      />
      <p className="max-w-prose">{saved ? saved.text : briefingSentences(facts).join(' ')}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted">
        <span role="status">
          {isWriting
            ? 'Rédaction en cours…'
            : isByModel
              ? `Rédigé par l’assistant (${saved.model})`
              : null}
        </span>
        {saved && !isCurrent && !isWriting && canWrite && (
          <Button variant="ghost" size="sm" onClick={() => void write()}>
            Mettre à jour
          </Button>
        )}
      </div>
      <dl className="mt-5 grid gap-x-8 gap-y-3 @md:grid-cols-2 @md:gap-y-5 @4xl:grid-cols-3">
        {facts.map((fact) => (
          <Fact
            key={fact.key}
            fact={fact}
            isNew={isCurrent && (saved?.news.includes(fact.key) ?? false)}
          />
        ))}
      </dl>
      {advice.length > 0 && (
        <div className="mt-6 max-w-prose">
          <p className="font-semibold">
            {moment === 'evening' ? 'Pour ce soir et demain' : 'Pour la suite de la journée'}
          </p>
          {advice.slice(0, 2).map((id) => (
            <p key={id} className="mt-1">
              {ADVICE[id]}
            </p>
          ))}
        </div>
      )}
      <Link href="/coach" className={buttonClass({ variant: 'secondary', size: 'sm' }, 'mt-4')}>
        {settings.sport ? 'Voir mes prochains jours' : 'Indiquer mes sports'}
      </Link>
    </Card>
  );
}
