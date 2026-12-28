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
  SERIES_COLORS,
  SegmentBar,
} from '@health/ui';
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ActivityRow } from '@/components/activity-parts';
import { CustomizeDialog } from '@/components/customize-dialog';
import { GoalSummary } from '@/components/goal-summary';
import { MetricChart } from '@/components/metric-chart';
import { MetricTile } from '@/components/metric-tile';
import { HeaderActions } from '@/components/page-header';
import { PhotoBanner } from '@/components/photo-banner';
import { WaterButtons } from '@/components/quick-add';
import { useHealth } from '@/data/provider';
import type { WidgetId } from '@/data/settings';
import { evaluateGoal } from '@/features/goals';
import { valueOn } from '@/features/metrics';
import { hasComparison, morningReport, NO_COMPARISON } from '@/features/reports';
import { formatDay, formatMinutes, formatNumber, greeting, SOURCE_LABELS } from '@/lib/format';
import { sleepSegments } from '@/lib/sleep';

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="shrink-0 text-sm font-semibold text-forest hover:underline">
      {children}
    </Link>
  );
}

function DateNavigation({ date }: { date: DayKey }) {
  const { health } = useHealth();
  const router = useRouter();
  const first = health.days[0]!.date;
  const go = (day: DayKey) => {
    if (day < first || day > health.today) return;
    router.replace(day === health.today ? '/' : `/?date=${day}`, { scroll: false });
  };
  const arrow =
    'rounded-control flex size-10 items-center justify-center hover:bg-forest disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        aria-label="Jour précédent"
        disabled={date <= first}
        onClick={() => go(addDays(date, -1))}
        className={arrow}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <input
        type="date"
        aria-label="Date affichée"
        value={date}
        min={first}
        max={health.today}
        onChange={(event) => event.target.value && go(event.target.value)}
        className="h-10 rounded-control border border-sage/50 bg-transparent px-3 text-base [color-scheme:dark] sm:text-sm"
      />
      <button
        type="button"
        aria-label="Jour suivant"
        disabled={date >= health.today}
        onClick={() => go(addDays(date, 1))}
        className={arrow}
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
      {date !== health.today && (
        <button
          type="button"
          onClick={() => go(health.today)}
          className="h-10 rounded-control px-3 text-sm font-semibold hover:bg-forest"
        >
          Aujourd’hui
        </button>
      )}
    </div>
  );
}

function Widget({ id, date }: { id: WidgetId; date: DayKey }) {
  const { health, format } = useHealth();
  const day = health.days.find((item) => item.date === date)!;
  switch (id) {
    case 'report': {
      const report = morningReport(health, date, format);
      return (
        <>
          <CardHeader
            title="Bilan de la journée"
            description="Règles de calcul, sans IA"
            action={<MoreLink href="/bilan">Bilan complet</MoreLink>}
          />
          <div className="grid gap-5 text-sm sm:grid-cols-2">
            <div>
              <h3 className="mb-1.5 font-semibold">Conseils</h3>
              <ul className="space-y-1.5">
                {report.advice.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1.5 font-semibold">
                {report.cautions.length ? 'À surveiller' : 'Points positifs'}
              </h3>
              <ul className="space-y-1.5">
                {(report.cautions.length
                  ? report.cautions
                  : report.positives.length
                    ? report.positives
                    : [
                        hasComparison(report)
                          ? 'Vos mesures sont conformes à vos habitudes.'
                          : NO_COMPARISON,
                      ]
                ).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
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
      return (
        <>
          <CardHeader
            title="Nutrition"
            action={<MoreLink href={`/nutrition?date=${date}`}>Journal</MoreLink>}
          />
          {intake ? (
            <>
              <p className="mb-4">
                <Metric value={formatNumber(intake.kcal)} unit="kcal saisies" />
              </p>
              <SegmentBar
                segments={(
                  [
                    ['Protéines', intake.protein, 4],
                    ['Glucides', intake.carbs, 4],
                    ['Lipides', intake.fat, 9],
                  ] as const
                ).map(([label, grams, kcal], index) => ({
                  key: label,
                  label,
                  value: grams * kcal,
                  display: format.text('grams', grams),
                  color: SERIES_COLORS[index]!,
                }))}
              />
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
          <div className="grid gap-6 md:grid-cols-2">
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
              {health.goals.slice(0, 5).map((goal) => (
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

export function DashboardView() {
  const { health, settings, format } = useHealth();
  const [isCustomizing, setIsCustomizing] = useState(false);
  const requested = useSearchParams().get('date');
  const date = inRange(health.days, requested ?? '', requested ?? '')[0]?.date ?? health.today;
  const report = morningReport(health, date, format);
  const recovery = valueOn(health, 'recovery', date);
  const visible = settings.widgets.filter((widget) => widget.isVisible);
  return (
    <>
      <PhotoBanner photo="home">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-white">{formatDay.long(date)}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {greeting(new Date(), health.profile.timeZone)} {health.profile.firstName}
            </h1>
          </div>
          <HeaderActions isOnDark />
        </div>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-xl">
            <p className="text-xl font-semibold sm:text-2xl">{report.headline}</p>
            {recovery !== null && (
              <p className="mt-1 text-sm text-white">
                Récupération estimée à {recovery} sur 100, à titre indicatif.
              </p>
            )}
          </div>
          <DateNavigation date={date} />
        </div>
      </PhotoBanner>

      {!health.connections.length && (
        <Card>
          <EmptyState
            title="Importez vos premières mesures"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/sources" className={buttonClass()}>
                  Connecter une application
                </Link>
                <Link href="/sources/ajouter" className={buttonClass({ variant: 'secondary' })}>
                  Importer mes données
                </Link>
              </div>
            }
          >
            Garmin, Apple Santé, RENPHO ou Strava : déposez un export et ce tableau se remplit. Vous
            pouvez aussi tout saisir à la main.
          </EmptyState>
        </Card>
      )}

      <section
        aria-label="Indicateurs principaux"
        className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 2xl:grid-cols-6"
      >
        {settings.keyMetrics.map((metric) => (
          <MetricTile key={metric} metric={metric} date={date} />
        ))}
      </section>

      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight">Le détail de votre journée</h2>
        <Button variant="secondary" size="sm" onClick={() => setIsCustomizing(true)}>
          <SlidersHorizontal className="size-4" aria-hidden />
          Personnaliser
        </Button>
      </div>
      {visible.length ? (
        <div className="grid grid-flow-row-dense gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((widget) => (
            <Card key={widget.id} className={cn(widget.isWide && 'md:col-span-2')}>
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
      <CustomizeDialog isOpen={isCustomizing} onClose={() => setIsCustomizing(false)} />
    </>
  );
}
