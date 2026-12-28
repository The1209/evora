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
import { Lightbulb, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { writeBriefing } from '@/data/assistant';
import { updateEntries, useHealth } from '@/data/provider';
import { buildBriefing } from '@/features/briefing';
import { useAssistant } from './use-journal';

function Fact({ fact, isNew }: { fact: BriefingFact; isNew: boolean }) {
  return (
    <div className="min-w-0 border-t border-line pt-3">
      <dt className="flex items-center gap-2 text-sm text-muted">
        {fact.label}
        {isNew && <Badge>Nouveau</Badge>}
      </dt>
      <dd className="mt-0.5 font-semibold break-words">
        {fact.value}
        {fact.comment && (
          <span
            className={cn(
              'block text-sm font-normal',
              fact.tone === 'watch' ? 'text-caution-ink' : 'text-muted',
            )}
          >
            {fact.comment}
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
            className="shrink-0 text-sm font-semibold text-forest hover:underline"
          >
            Ma forme
          </Link>
        }
      />
      <p className="max-w-prose text-lg">
        {saved ? saved.text : briefingSentences(facts).join(' ')}
      </p>
      <div className="mt-2 flex min-h-6 flex-wrap items-center gap-x-3 text-xs text-muted">
        <span role="status" className="flex items-center gap-1.5">
          {(isWriting || isByModel) && <Sparkles className="size-3.5 text-forest" aria-hidden />}
          {isWriting
            ? 'Votre IA rédige le récapitulatif…'
            : isByModel
              ? `Rédigé par votre IA (${saved.model}), à partir de vos mesures`
              : 'Rédigé par des règles, à partir de vos mesures'}
        </span>
        {saved && !isCurrent && !isWriting && canWrite && (
          <Button variant="ghost" size="sm" onClick={() => void write()}>
            Mettre à jour
          </Button>
        )}
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {facts.map((fact) => (
          <Fact
            key={fact.key}
            fact={fact}
            isNew={isCurrent && (saved?.news.includes(fact.key) ?? false)}
          />
        ))}
      </dl>
      {advice.length > 0 && (
        <div className="mt-5 flex gap-3 rounded-control bg-sage-soft p-4">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-forest" aria-hidden />
          <div>
            <p className="font-semibold">
              {moment === 'evening' ? 'Pour ce soir et demain' : 'Pour la suite de la journée'}
            </p>
            {advice.slice(0, 2).map((id) => (
              <p key={id} className="mt-1">
                {ADVICE[id]}
              </p>
            ))}
          </div>
        </div>
      )}
      <Link href="/coach" className={buttonClass({ variant: 'secondary', size: 'sm' }, 'mt-4')}>
        {settings.sport ? 'Voir mes prochains jours' : 'Indiquer mes sports'}
      </Link>
    </Card>
  );
}
