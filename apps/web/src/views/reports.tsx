'use client';

import { addDays } from '@health/analytics';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  Notice,
  ScatterPlot,
  SegmentedControl,
  useToast,
} from '@health/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ActivityRow } from '@/components/activity-parts';
import { AssistantPanel } from '@/components/assistant-panel';
import { EvolutionReport } from '@/components/evolution-report';
import { DaySwitcher, useDay } from '@/components/day-switcher';
import { MonthReviewTab } from '@/components/month-review';
import { PageHeader } from '@/components/page-header';
import { ReportView } from '@/components/report-view';
import { useHealth } from '@/data/provider';
import { findInsights, insightSentence } from '@/features/insights';
import { METRICS, metricSource } from '@/features/metrics';
import {
  activityReport,
  calendarPeriod,
  eveningReport,
  morningReport,
  PERIOD_LABELS,
  periodReport,
  type PeriodKind,
} from '@/features/reports';
import { downloadFile, toCsv } from '@/lib/download';
import { formatDay, formatNumber } from '@/lib/format';

const TABS = [
  { value: 'matin', label: 'Matin' },
  { value: 'soir', label: 'Soir' },
  { value: 'sport', label: 'Après le sport' },
  { value: 'mois', label: 'Mois' },
  { value: 'periodes', label: 'Périodes' },
  { value: 'evolution', label: 'Mon évolution' },
  { value: 'relations', label: 'Relations' },
  { value: 'questions', label: 'Questions' },
] as const;

type Tab = (typeof TABS)[number]['value'];

function EveningTab() {
  const { health, format } = useHealth();
  const [day, setDay] = useDay();
  const date = day === health.today ? addDays(health.today, -1) : day;
  const report = eveningReport(health, date, format);
  return (
    <div className="space-y-8">
      <DaySwitcher date={day} onChange={setDay} />
      {day === health.today && (
        <Notice title="La journée n’est pas terminée">
          Le bilan du soir sera disponible demain. Voici celui d’hier.
        </Notice>
      )}
      {report && <ReportView title="Bilan du soir" report={report} />}
    </div>
  );
}

function MorningTab() {
  const { health, format } = useHealth();
  const [day, setDay] = useDay();
  return (
    <div className="space-y-8">
      <DaySwitcher date={day} onChange={setDay} />
      <ReportView title="Bilan du matin" report={morningReport(health, day, format)} />
    </div>
  );
}

function SportTab() {
  const { health, format } = useHealth();
  return (
    <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
      {health.activities.slice(0, 6).map((activity) => {
        const report = activityReport(health, activity, format);
        return (
          <Card key={activity.id}>
            <ActivityRow activity={activity} format={format} />
            <p className="mt-4 mb-2 text-lg font-semibold">{report.headline}</p>
            <ul className="space-y-1.5 text-sm">
              {report.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

function PeriodsTab() {
  const { health, format } = useHealth();
  const toast = useToast();
  const [kind, setKind] = useState<PeriodKind>('week');
  const [offset, setOffset] = useState(0);
  const range = calendarPeriod(kind, health.today, offset);
  const report = periodReport(health, range);
  const title = `${PERIOD_LABELS[kind]} du ${formatDay.medium(range.from)} au ${formatDay.medium(range.to)}`;
  const show = (metric: keyof typeof METRICS, value: number | null) =>
    value === null ? 'Non mesuré' : format.text(METRICS[metric].quantity, value);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          label="Durée du bilan"
          value={kind}
          options={(Object.keys(PERIOD_LABELS) as PeriodKind[]).map((value) => ({
            value,
            label: PERIOD_LABELS[value],
          }))}
          onChange={(value) => {
            setKind(value);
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
          title={title}
          description={
            report ? `Moyennes par jour, comparées aux ${report.days} jours précédents` : undefined
          }
          action={
            report && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  downloadFile(
                    `bilan-${range.from}.csv`,
                    toCsv(
                      ['Indicateur', 'Moyenne', 'Periode precedente', 'Jours mesures', 'Source'],
                      report.rows.map(({ metric, comparison }) => [
                        METRICS[metric].label,
                        comparison.current,
                        comparison.previous,
                        comparison.coverage,
                        metricSource(health, metric),
                      ]),
                    ),
                    'text/csv',
                  );
                  toast('Bilan exporté');
                }}
              >
                Exporter
              </Button>
            )
          }
        />
        {report ? (
          <>
            {report.isOngoing && (
              <Notice className="mb-4">
                Période en cours, comparée jusqu’au {formatDay.medium(report.comparedTo)}.
              </Notice>
            )}
            <DataTable
              caption={title}
              rows={report.rows}
              rowKey={(row) => row.metric}
              columns={[
                { key: 'label', header: 'Indicateur', cell: (row) => METRICS[row.metric].label },
                {
                  key: 'current',
                  header: 'Période',
                  align: 'right',
                  cell: (row) => (
                    <strong className="font-semibold">
                      {show(row.metric, row.comparison.current)}
                    </strong>
                  ),
                },
                {
                  key: 'previous',
                  header: 'Précédente',
                  align: 'right',
                  cell: (row) => show(row.metric, row.comparison.previous),
                },
                {
                  key: 'difference',
                  header: 'Écart',
                  align: 'right',
                  cell: ({ metric, comparison }) =>
                    comparison.difference === null
                      ? 'Non comparable'
                      : format.delta(METRICS[metric].quantity, comparison.difference),
                },
                {
                  key: 'coverage',
                  header: 'Jours mesurés',
                  align: 'right',
                  cell: (row) => `${row.comparison.coverage} sur ${row.comparison.length}`,
                },
              ]}
            />
          </>
        ) : (
          <EmptyState title="Aucun jour complet sur cette période">
            {offset === 0
              ? 'La période vient de commencer. Consultez la précédente.'
              : 'Cette période précède vos premières données.'}
          </EmptyState>
        )}
      </Card>
    </div>
  );
}

function RelationsTab() {
  const { health, settings, format } = useHealth();
  const insights = findInsights(health, settings.analysis);
  const [selected, setSelected] = useState(0);
  const insight = insights[Math.min(selected, insights.length - 1)];
  if (!insight) {
    return (
      <Card>
        <EmptyState title="Analyses désactivées">
          Autorisez au moins deux catégories de données dans les paramètres.
        </EmptyState>
      </Card>
    );
  }
  const [x, y] = [METRICS[insight.x], METRICS[insight.y]];
  const lag = insight.lagDays ? ', le lendemain' : '';
  return (
    <div className="space-y-8">
      <Notice title="Une association n’est pas une cause">
        Deux mesures peuvent varier ensemble à cause d’un troisième facteur. Relations calculées sur
        un an, à partir de 30 jours communs.
      </Notice>
      <div className="grid gap-x-10 gap-y-8 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Card>
          <ul>
            {insights.map((item, index) => (
              <li key={`${item.x}-${item.y}`}>
                <button
                  type="button"
                  aria-pressed={item === insight}
                  onClick={() => setSelected(index)}
                  className="w-full space-y-2 rounded-control p-3 text-left text-sm hover:bg-canvas aria-pressed:bg-sage-soft"
                >
                  <span className="block">{insightSentence(item)}</span>
                  <Badge tone={item.result.status === 'relation' ? 'positive' : 'neutral'}>
                    {item.result.status === 'relation'
                      ? 'Association détectée'
                      : item.result.status === 'no-relation'
                        ? 'Pas d’association nette'
                        : 'Données insuffisantes'}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader
            title={`${x.label} et ${y.label.toLowerCase()}`}
            description={`${insight.result.pairs} jours comparés`}
          />
          <ScatterPlot
            description={`Nuage de points : ${insightSentence(insight)}`}
            points={insight.result.points.map((point) => ({
              label: formatDay.medium(point.date),
              x: point.x,
              y: point.y,
            }))}
            x={{ label: x.label, format: (value) => format.quantity(x.quantity, value).value }}
            y={{
              label: `${y.label}${lag}`,
              format: (value) => format.quantity(y.quantity, value).value,
            }}
          />
          <dl className="mt-4 space-y-2 text-sm">
            <div>
              <dt className="font-semibold">Coefficient de Spearman</dt>
              <dd className="text-muted">
                {insight.result.rho === null
                  ? 'Non calculé'
                  : `${formatNumber(insight.result.rho, 2)}, intervalle à 99 % de ${formatNumber(insight.result.interval![0], 2)} à ${formatNumber(insight.result.interval![1], 2)}`}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Autres explications possibles</dt>
              <dd className="text-muted">{insight.confounders}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}

export function ReportsView() {
  const requested = useSearchParams().get('vue');
  const [tab, setTab] = useState<Tab>(
    TABS.find((item) => item.value === requested)?.value ?? 'matin',
  );
  return (
    <>
      <PageHeader title="Mon bilan" description="Vos mesures comparées à vos propres habitudes.">
        <SegmentedControl label="Type de bilan" value={tab} options={[...TABS]} onChange={setTab} />
      </PageHeader>
      {tab === 'matin' && <MorningTab />}
      {tab === 'soir' && <EveningTab />}
      {tab === 'sport' && <SportTab />}
      {tab === 'mois' && <MonthReviewTab />}
      {tab === 'periodes' && <PeriodsTab />}
      {tab === 'evolution' && <EvolutionReport />}
      {tab === 'relations' && <RelationsTab />}
      {tab === 'questions' && <AssistantPanel />}
    </>
  );
}
