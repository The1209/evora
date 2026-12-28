'use client';

import {
  aggregate,
  inRange,
  linearTrend,
  mean,
  median,
  standardDeviation,
  type Aggregation,
} from '@health/analytics';
import type { MetricId } from '@health/types';
import {
  Button,
  Card,
  CardHeader,
  DataTable,
  Disclosure,
  IconButton,
  SegmentedControl,
  SelectField,
  TextField,
  useToast,
} from '@health/ui';
import { Download, Plus, Save, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { MetricChart } from '@/components/metric-chart';
import { PageHeader } from '@/components/page-header';
import { aggregationFor, PeriodPicker, usePeriod } from '@/components/period-picker';
import type { SavedView } from '@/data/health';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { comparableSeries, METRIC_LIST, METRICS, metricSource } from '@/features/metrics';
import { downloadFile, toCsv } from '@/lib/download';
import { WEEKS_PER_MONTH } from '@/lib/format';

const MAX_METRICS = 4;

const PRESETS: SavedView[] = [
  { id: 'preset-weight', name: 'Poids et apport calorique', metrics: ['weight', 'energyIntake'] },
  { id: 'preset-sleep', name: 'Sommeil et récupération', metrics: ['sleepDuration', 'recovery'] },
  { id: 'preset-stress', name: 'Stress et variabilité cardiaque', metrics: ['stress', 'hrv'] },
  {
    id: 'preset-muscle',
    name: 'Sport et masse musculaire',
    metrics: ['trainingMinutes', 'muscleMass'],
  },
  { id: 'preset-alcohol', name: 'Alcool et cœur la nuit', metrics: ['alcohol', 'nightHeartRate'] },
];

export function TrendsView() {
  const { health, entries, format } = useHealth();
  const toast = useToast();
  const period = usePeriod('180');
  const [metrics, setMetrics] = useState<MetricId[]>(['weight', 'energyIntake']);
  const [grouping, setGrouping] = useState<Aggregation | 'auto'>('auto');
  const [error, setError] = useState<string>();
  const aggregation = grouping === 'auto' ? aggregationFor(period.from, period.to) : grouping;
  const views = [...PRESETS, ...entries.views];
  const active = views.find((view) => view.metrics.join() === metrics.join());
  const available = METRIC_LIST.filter((metric) => !metrics.includes(metric.id));

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get('name')).trim();
    if (!name) {
      setError('Donnez un nom à cette vue.');
      return;
    }
    updateEntries((current) => ({ views: [...current.views, { id: createId(), name, metrics }] }));
    setError(undefined);
    form.reset();
    toast('Vue enregistrée');
  };

  const exportCsv = () => {
    const series = metrics.map((metric) =>
      aggregate(
        inRange(comparableSeries(health, metric), period.from, period.to),
        aggregation,
        METRICS[metric].aggregation,
      ),
    );
    const byDate = series.map(
      (points) => new Map(points.map((point) => [point.date, point.value])),
    );
    const dates = [
      ...new Set(series.flatMap((points) => points.map((point) => point.date))),
    ].sort();
    downloadFile(
      `evolutions-${period.from}-${period.to}.csv`,
      toCsv(
        ['Date', ...metrics.map((metric) => METRICS[metric].label)],
        dates.map((date) => [date, ...byDate.map((values) => values.get(date) ?? null)]),
      ),
      'text/csv',
    );
    toast('Données exportées');
  };

  return (
    <>
      <PageHeader
        title="Évolutions"
        description="Comparez jusqu’à quatre indicateurs sur la même période."
      >
        <PeriodPicker period={period} />
        <SegmentedControl
          label="Regroupement"
          value={grouping}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'day', label: 'Jour' },
            { value: 'week', label: 'Semaine' },
            { value: 'month', label: 'Mois' },
          ]}
          onChange={setGrouping}
        />
        <Button variant="secondary" onClick={exportCsv}>
          <Download className="size-4" aria-hidden />
          Exporter en CSV
        </Button>
      </PageHeader>

      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-72">
            <SelectField
              label="Vue"
              value={active?.id ?? ''}
              options={[
                ...(active ? [] : [{ value: '', label: 'Sélection personnalisée' }]),
                ...views.map((view) => ({ value: view.id, label: view.name })),
              ]}
              onChange={(event) => {
                const view = views.find((item) => item.id === event.target.value);
                if (view) setMetrics(view.metrics.filter((metric) => metric in METRICS));
              }}
            />
          </div>
          <div className="w-full sm:w-64">
            <SelectField
              label="Ajouter un indicateur"
              value=""
              disabled={metrics.length >= MAX_METRICS}
              options={[
                {
                  value: '',
                  label: metrics.length >= MAX_METRICS ? 'Quatre au maximum' : 'Choisir',
                },
                ...available.map((metric) => ({ value: metric.id, label: metric.label })),
              ]}
              onChange={(event) =>
                event.target.value && setMetrics([...metrics, event.target.value as MetricId])
              }
            />
          </div>
          {!active && (
            <form onSubmit={save} className="flex items-end gap-2" noValidate>
              <TextField label="Nom de la vue" name="name" maxLength={60} error={error} />
              <Button type="submit" variant="secondary">
                <Save className="size-4" aria-hidden />
                Enregistrer
              </Button>
            </form>
          )}
          {active && entries.views.some((view) => view.id === active.id) && (
            <Button
              variant="danger"
              onClick={() =>
                updateEntries((current) => ({
                  views: current.views.filter((view) => view.id !== active.id),
                }))
              }
            >
              <Trash2 className="size-4" aria-hidden />
              Supprimer la vue
            </Button>
          )}
        </div>
      </Card>

      {metrics.length === 0 && (
        <Card>
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
            <Plus className="size-4" aria-hidden />
            Ajoutez un indicateur pour commencer.
          </p>
        </Card>
      )}
      <div className="space-y-4">
        {metrics.map((metric) => (
          <Card key={metric}>
            <CardHeader
              title={METRICS[metric].label}
              description={metricSource(health, metric)}
              action={
                <IconButton
                  label={`Retirer : ${METRICS[metric].label}`}
                  onClick={() => setMetrics(metrics.filter((item) => item !== metric))}
                >
                  <X className="size-4" aria-hidden />
                </IconButton>
              }
            />
            <MetricChart
              metric={metric}
              from={period.from}
              to={period.to}
              aggregation={aggregation}
              isSmoothed={METRICS[metric].aggregation === 'mean'}
              height={200}
            />
          </Card>
        ))}
      </div>

      {metrics.length > 0 && (
        <Disclosure title="Statistiques" description="Moyenne, écarts et tendance sur la période">
          <Card>
            <DataTable
              caption="Statistiques descriptives"
              rows={metrics.map((metric) => {
                const points = inRange(comparableSeries(health, metric), period.from, period.to);
                const values = points.map((point) => point.value).filter((value) => value !== null);
                return { metric, points, values };
              })}
              rowKey={(row) => row.metric}
              columns={[
                { key: 'label', header: 'Indicateur', cell: (row) => METRICS[row.metric].label },
                ...(
                  [
                    ['Moyenne', mean],
                    ['Médiane', median],
                    ['Écart type', standardDeviation],
                    ['Minimum', (values: number[]) => (values.length ? Math.min(...values) : null)],
                    ['Maximum', (values: number[]) => (values.length ? Math.max(...values) : null)],
                  ] as [string, (values: number[]) => number | null][]
                ).map(([header, compute]) => ({
                  key: header,
                  header,
                  align: 'right' as const,
                  cell: (row: { metric: MetricId; values: number[] }) => {
                    const value = compute(row.values);
                    return value === null
                      ? 'Absent'
                      : format.text(METRICS[row.metric].quantity, value);
                  },
                })),
                {
                  key: 'trend',
                  header: 'Tendance par mois',
                  align: 'right' as const,
                  cell: (row) => {
                    const trend = linearTrend(row.points);
                    return !trend
                      ? 'Non calculable'
                      : trend.isSignificant
                        ? format.delta(
                            METRICS[row.metric].quantity,
                            trend.perWeek * WEEKS_PER_MONTH,
                          )
                        : 'Stable';
                  },
                },
                {
                  key: 'count',
                  header: 'Jours',
                  align: 'right' as const,
                  cell: (row) => row.values.length,
                },
              ]}
            />
          </Card>
        </Disclosure>
      )}
    </>
  );
}
