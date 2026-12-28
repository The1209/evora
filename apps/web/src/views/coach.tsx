'use client';

import { addDays } from '@health/analytics';
import {
  describeSession,
  explainDay,
  FORMS,
  planByRules,
  readForm,
  type PlannedDay,
  type SportProfile,
} from '@health/evolution';
import { Badge, Button, Card, CardHeader, Dialog, Notice, useToast } from '@health/ui';
import { useState } from 'react';
import { AssistantUnavailable } from '@/components/assistant-chat';
import { MetricTrend } from '@/components/metric-trend';
import { PageHeader } from '@/components/page-header';
import { SportProfileForm } from '@/components/sport-profile-form';
import { useAssistant } from '@/components/use-journal';
import { COACH_STEPS, runCoach } from '@/data/assistant';
import { updateEntries, useHealth } from '@/data/provider';
import { buildSituation } from '@/features/coach';
import { formatDay, formatMinutes } from '@/lib/format';

const INTENSITIES = { easy: 'Facile', moderate: 'Modérée', hard: 'Intense' };

function Plan({ profile }: { profile: SportProfile }) {
  const { health, entries, settings } = useHealth();
  const toast = useToast();
  const state = useAssistant();
  const [step, setStep] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const { situation, excludedStrava } = buildSituation(health, entries, settings, profile);
  const { form, reasons } = readForm(situation);
  // Un programme de la veille ne tient pas compte de la nuit passée : il n'est plus affiché.
  const advice = entries.coachAdvice.find(({ date }) => date === health.today);
  const days: (PlannedDay & { why: string })[] =
    advice?.days ??
    planByRules(situation).map((day) => ({ ...day, why: explainDay(day, situation) }));
  const isReady = state !== 'loading' && state.status === 'ready';

  const run = async () => {
    setError(null);
    const { data, error: failure } = await runCoach(situation, setStep);
    setStep(null);
    setError(failure);
    if (data) updateEntries(() => ({ coachAdvice: [data] }));
  };

  return (
    <>
      <div className="grid items-start gap-x-10 gap-y-8 @4xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-8">
          <Card>
            <CardHeader title="Votre forme aujourd’hui" />
            <p className="text-xl font-semibold">{FORMS[form]}</p>
            {reasons.length ? (
              <ul className="mt-3 space-y-1.5 text-sm">
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm">
                Notez votre fatigue dans Récupération, ou importez vos nuits.
              </p>
            )}
            {advice && !/\d/.test(advice.summary) && (
              <p className="mt-4 border-t border-line pt-4 text-sm">{advice.summary}</p>
            )}
            <p className="mt-4 text-xs text-muted">
              Repère sportif, sans valeur médicale. En cas de douleur ou de malaise, arrêtez et
              consultez.
            </p>
          </Card>
          <AssistantUnavailable state={state} />
          {isReady && (
            <Card>
              <Button className="w-full" disabled={step !== null} onClick={() => void run()}>
                {advice ? 'Refaire l’analyse' : 'Analyser ma forme'}
              </Button>
              <div role="status">
                {step !== null && (
                  <p className="mt-3 text-sm">
                    Étape {step + 1} sur {COACH_STEPS.length} : {COACH_STEPS[step]}
                  </p>
                )}
              </div>
              {error && (
                <Notice tone="caution" className="mt-3">
                  {error}
                </Notice>
              )}
              <p className="mt-3 text-xs text-muted">
                Un résumé chiffré de vos 28 derniers jours est lu par {state.model}, sur votre
                serveur.
                {excludedStrava > 0 &&
                  ` ${excludedStrava} séances Strava en sont exclues : ses conditions interdisent de les transmettre à une IA.`}
              </p>
            </Card>
          )}
        </div>
        <Card>
          <CardHeader
            title="Les sept prochains jours"
            description={
              advice ? `Proposé par ${advice.model}, vérifié par des règles de prudence` : undefined
            }
            action={
              <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
                Mes sports
              </Button>
            }
          />
          <ol className="divide-y divide-line">
            {days.map((day) => {
              const session = describeSession(day.choice, situation);
              return (
                <li key={day.date} className="grid gap-x-5 py-4 sm:grid-cols-[120px_minmax(0,1fr)]">
                  <p className="text-sm text-muted first-letter:uppercase">
                    {day.date === health.today ? 'Aujourd’hui' : formatDay.long(day.date)}
                  </p>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {session ? `${session.sport} : ${session.title}` : 'Repos'}
                      {session && (
                        <Badge tone={session.intensity === 'hard' ? 'caution' : 'neutral'}>
                          {INTENSITIES[session.intensity]}, {formatMinutes(session.minutes)}
                        </Badge>
                      )}
                    </p>
                    {session && <p className="mt-1 text-sm">{session.content}</p>}
                    <p className="mt-1 text-sm text-muted">{day.why}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>
      <Card>
        <CardHeader title="Charge et récupération" description="28 derniers jours" />
        <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
          {(['trainingLoad', 'trainingMinutes', 'recovery', 'sleepDuration'] as const).map(
            (metric) => (
              <MetricTrend
                key={metric}
                metric={metric}
                date={health.today}
                from={addDays(health.today, -27)}
              />
            ),
          )}
        </div>
      </Card>
      <Dialog title="Mes sports" isOpen={isEditing} onClose={() => setIsEditing(false)}>
        <SportProfileForm
          initial={profile}
          onDone={() => {
            updateEntries(() => ({ coachAdvice: [] }));
            setIsEditing(false);
            toast('Sports enregistrés');
          }}
        />
      </Dialog>
    </>
  );
}

export function CoachView() {
  const { settings } = useHealth();
  return (
    <>
      <PageHeader title="Coach sportif" photo="coach" />
      {settings.sport ? (
        <Plan profile={settings.sport} />
      ) : (
        <Card className="mx-auto max-w-xl">
          <CardHeader
            title="Que pratiquez-vous ?"
            description="Un joueur de tennis et une nageuse n’ont pas besoin des mêmes séances."
          />
          <SportProfileForm initial={null} />
        </Card>
      )}
    </>
  );
}
