'use client';

import { addDays, inRange, loadRatio, sleepMinutes } from '@health/analytics';
import type { DayKey } from '@health/types';
import {
  Button,
  buttonClass,
  Card,
  CardHeader,
  cn,
  DataList,
  EmptyState,
  Metric,
  SegmentBar,
} from '@health/ui';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ActivityRow } from '@/components/activity-parts';
import { DaySwitcher } from '@/components/day-switcher';
import { ConnectCard } from '@/components/connect-card';
import { CustomizeDialog } from '@/components/customize-dialog';
import { GoalSummary } from '@/components/goal-summary';
import { MetricChart } from '@/components/metric-chart';
import { MetricTrend } from '@/components/metric-trend';
import { PageTitle } from '@/components/page-header';
import { PagePhoto } from '@/components/page-photo';
import { WaterButtons } from '@/components/quick-add';
import { useHealth } from '@/data/provider';
import type { WidgetId } from '@/data/settings';
import { evaluateGoal } from '@/features/goals';
import { valueOn } from '@/features/metrics';
import { macroSegments } from '@/features/nutrition';
import { hasComparison, morningReport, NO_COMPARISON } from '@/features/reports';
import { formatDay, formatMinutes, formatNumber, SOURCE_LABELS } from '@/lib/format';
import { sleepSegments } from '@/lib/sleep';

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

function DateNavigation({ date }: { date: DayKey }) {
  const { health } = useHealth();
  const router = useRouter();
  return (
    <DaySwitcher
      date={date}
      onChange={(day) =>
        router.replace(day === health.today ? '/forme' : `/forme?date=${day}`, { scroll: false })
      }
    />
  );
}

function Widget({ id, date }: { id: WidgetId; date: DayKey }) {
  const { health, format } = useHealth();
  const day = health.days.find((item) => item.date === date)!;
  switch (id) {
    case 'report': {
      const report = morningReport(health, date, format);
      // Le premier conseil est déjà en tête de page.
      const notes = [...report.cautions, ...report.advice.slice(1)].slice(0, 3);
      return (
        <>
          <CardHeader title="À retenir" action={<MoreLink href="/bilan">Bilan complet</MoreLink>} />
          <ul className="space-y-2.5">
            {(notes.length
              ? notes
              : [
                  hasComparison(report)
                    ? 'Vos mesures sont conformes à vos habitudes.'
                    : NO_COMPARISON,
                ]
            ).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      );
    }
    case 'activity': {
      const activities = health.activities.filter((activity) => activity.date === date);
      const latest = health.activities.find((activity) => activity.date < date);
      return (
        <>
          <CardHeader
            title="Activité physique"
            action={<MoreLink href="/activite">Tout voir</MoreLink>}
          />
          <DataList
            items={[
              { label: 'Pas', value: day.steps === null ? 'Non mesurés' : formatNumber(day.steps) },
              {
                label: 'Énergie active',
                value:
                  day.activeKcal === null ? 'Non mesurée' : format.text('energy', day.activeKcal),
              },
            ]}
          />
          <p className="mt-4 text-sm text-muted">
            {activities.length
              ? 'Séance du jour'
              : latest
                ? 'Aucune séance ce jour. Dernière séance :'
                : 'Aucune séance enregistrée.'}
          </p>
          {(activities.length ? activities : latest ? [latest] : []).map((activity) => (
            <ActivityRow key={activity.id} activity={activity} format={format} />
          ))}
        </>
      );
    }
    case 'sleep': {
      const night = health.nights.find((item) => item.date === date);
      return (
        <>
          <CardHeader
            title="Sommeil"
            action={<MoreLink href={`/sommeil?date=${date}`}>Détail</MoreLink>}
          />
          {night ? (
            <>
              <p className="mb-4 flex items-baseline justify-between">
                <Metric value={formatMinutes(sleepMinutes(night))} />
                <span className="text-sm text-muted">
                  {format.clock(night.startAt)} à {format.clock(night.endAt)}
                </span>
              </p>
              <SegmentBar segments={sleepSegments(night)} />
            </>
          ) : (
            <EmptyState title="Nuit non mesurée">Aucune source n’a fourni cette nuit.</EmptyState>
          )}
        </>
      );
    }
    case 'nutrition': {
      const intake = health.intakeByDay.get(date);
      const macros = intake ? macroSegments(intake, format) : [];
      return (
        <>
          <CardHeader
            title="Nutrition"
            action={<MoreLink href={`/nutrition?date=${date}`}>Journal</MoreLink>}
          />
          {intake ? (
            <>
              <p className="mb-4">
                <Metric value={formatNumber(intake.kcal)} unit="kcal" />
              </p>
              {macros.length > 0 && <SegmentBar segments={macros} />}
            </>
          ) : (
            <EmptyState
              title="Aucun repas saisi"
              action={
                <Link
                  href={`/nutrition?date=${date}`}
                  className={buttonClass({ variant: 'secondary', size: 'sm' })}
                >
                  Ajouter un repas
                </Link>
              }
            />
          )}
        </>
      );
    }
    case 'hydration':
      return (
        <>
          <CardHeader title="Hydratation" />
          <p className="mb-4">
            <Metric
              value={day.hydrationMl === null ? null : formatNumber(day.hydrationMl / 1000, 2)}
              unit="L"
            />
          </p>
          <WaterButtons date={date} />
        </>
      );
    case 'body': {
      const latest = health.body.findLast((item) => item.date <= date);
      return (
        <>
          <CardHeader
            title="Composition corporelle"
            action={<MoreLink href="/composition">Détail</MoreLink>}
          />
          {latest ? (
            <>
              <DataList
                items={[
                  { label: 'Poids', value: format.text('mass', latest.weightKg) },
                  {
                    label: 'Masse grasse',
                    value:
                      latest.bodyFatPercent === null
                        ? 'Non mesurée'
                        : format.text('percent', latest.bodyFatPercent),
                  },
                  {
                    label: 'Masse musculaire',
                    value:
                      latest.muscleMassKg === null
                        ? 'Non mesurée'
                        : format.text('mass', latest.muscleMassKg),
                  },
                ]}
              />
              <p className="mt-3 text-xs text-muted">
                {SOURCE_LABELS[latest.source]}, {formatDay.medium(latest.date)}
              </p>
            </>
          ) : (
            <EmptyState title="Aucune pesée" />
          )}
        </>
      );
    }
    case 'evolution':
      return (
        <>
          <CardHeader
            title="Poids sur 30 jours"
            action={<MoreLink href="/evolutions">Évolutions</MoreLink>}
          />
          <MetricChart
            metric="weight"
            from={addDays(date, -29)}
            to={date}
            isSmoothed
            height={200}
          />
        </>
      );
    case 'load': {
      const ratio = loadRatio(health.days, date);
      return (
        <>
          <CardHeader
            title="Charge sportive et récupération"
            description={
              ratio === null
                ? 'Historique insuffisant'
                : `Charge sur 7 jours à ${formatNumber(ratio * 100)} % de votre moyenne sur 28 jours`
            }
            action={<MoreLink href="/recuperation">Détail</MoreLink>}
          />
          <div className="grid gap-6 @2xl:grid-cols-2">
            <div>
              <h3 className="text-sm text-muted">Charge par jour</h3>
              <MetricChart metric="trainingLoad" from={addDays(date, -27)} to={date} height={170} />
            </div>
            <div>
              <h3 className="text-sm text-muted">Récupération estimée</h3>
              <MetricChart metric="recovery" from={addDays(date, -27)} to={date} height={170} />
            </div>
          </div>
        </>
      );
    }
    case 'heart':
      return (
        <>
          <CardHeader
            title="Fréquence cardiaque au repos"
            description="14 derniers jours"
            action={<MoreLink href="/recuperation">Détail</MoreLink>}
          />
          <p className="mb-2">
            <Metric
              value={valueOn(health, 'restingHeartRate', date)?.toString() ?? null}
              unit="bpm"
            />
          </p>
          <MetricChart metric="restingHeartRate" from={addDays(date, -13)} to={date} height={150} />
        </>
      );
    case 'goals':
      return (
        <>
          <CardHeader title="Objectifs" action={<MoreLink href="/objectifs">Gérer</MoreLink>} />
          {health.goals.length ? (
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
          ) : (
            <EmptyState
              title="Aucun objectif"
              action={
                <Link
                  href="/objectifs"
                  className={buttonClass({ variant: 'secondary', size: 'sm' })}
                >
                  Créer un objectif
                </Link>
              }
            />
          )}
        </>
      );
  }
}

export function FitnessView() {
  const { health, settings, format } = useHealth();
  const [isCustomizing, setIsCustomizing] = useState(false);
  const requested = useSearchParams().get('date');
  const date = inRange(health.days, requested ?? '', requested ?? '')[0]?.date ?? health.today;
  const report = morningReport(health, date, format);
  const visible = settings.widgets.filter((widget) => widget.isVisible);
  return (
    <>
      <header>
        <PageTitle title="Ma forme" description={formatDay.long(date)} />
        <PagePhoto photo="recovery" />
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 max-sm:*:w-full sm:mt-5">
          <div className="max-w-xl">
            <p className="text-lg font-semibold">{report.headline}</p>
            <p className="mt-1">{report.advice[0]}</p>
          </div>
          <DateNavigation date={date} />
        </div>
      </header>

      {!health.connections.length && <ConnectCard />}

      <section
        aria-label="Indicateurs principaux"
        className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2"
      >
        {settings.keyMetrics.map((metric) => (
          <MetricTrend key={metric} metric={metric} date={date} from={addDays(date, -29)} />
        ))}
      </section>

      {visible.length ? (
        <div className="grid grid-flow-row-dense gap-x-10 gap-y-8 @2xl:grid-cols-2 @4xl:grid-cols-3">
          {visible.map((widget) => (
            <Card key={widget.id} className={cn(widget.isWide && '@2xl:col-span-2')}>
              <Widget id={widget.id} date={date} />
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="Tous les blocs sont masqués"
            action={<Button onClick={() => setIsCustomizing(true)}>Choisir des blocs</Button>}
          />
        </Card>
      )}
      <div>
        <Button variant="secondary" size="sm" onClick={() => setIsCustomizing(true)}>
          Personnaliser
        </Button>
      </div>
      <CustomizeDialog isOpen={isCustomizing} onClose={() => setIsCustomizing(false)} />
    </>
  );
}
