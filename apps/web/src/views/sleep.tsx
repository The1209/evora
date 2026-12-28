'use client';

import { bedtimeVariability, inRange, minutesOfDay, sleepMinutes } from '@health/analytics';
import type { SleepNight } from '@health/types';
import {
  Card,
  CardHeader,
  DataList,
  DataTable,
  EmptyState,
  Hypnogram,
  Metric,
  SegmentBar,
  TimeChart,
  type ChartRow,
} from '@health/ui';
import { DaySwitcher, useDay } from '@/components/day-switcher';
import { MetricCard } from '@/components/metric-chart';
import { PageHeader } from '@/components/page-header';
import { PeriodPicker, usePeriod } from '@/components/period-picker';
import { useHealth } from '@/data/provider';
import { formatDay, formatMinutes, formatNumber, SOURCE_LABELS } from '@/lib/format';
import { sleepSegments, STAGES } from '@/lib/sleep';

function NightDetail({ night }: { night: SleepNight }) {
  const { health, format } = useHealth();
  const day = health.days.find((item) => item.date === night.date);
  const segments = night.segments.map((segment) => ({
    key: String(segment.startMinute),
    level: STAGES[segment.stage].level,
    start: segment.startMinute,
    duration: segment.durationMinutes,
    color: STAGES[segment.stage].color,
    label: `${STAGES[segment.stage].label}, ${formatMinutes(segment.durationMinutes)}`,
  }));
  const optional = (value: number | null | undefined, show: (value: number) => string) =>
    value == null ? 'Non mesurée' : show(value);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-sm text-muted">Nuit du {formatDay.long(night.date)}</h2>
            <Metric value={formatMinutes(sleepMinutes(night))} size="lg" />
          </div>
          {night.sourceScore !== null && (
            <p className="text-sm text-muted">
              Score {SOURCE_LABELS[night.source]}{' '}
              <strong className="text-lg font-semibold text-ink">{night.sourceScore}</strong> sur
              100
            </p>
          )}
        </div>
        {segments.length > 0 ? (
          <Hypnogram
            description={`Phases de sommeil : ${sleepSegments(night)
              .map((item) => `${item.label} ${item.display}`)
              .join(', ')}`}
            segments={segments}
            levels={['Éveil', 'Paradoxal', 'Léger', 'Profond']}
            startLabel={format.clock(night.startAt)}
            endLabel={format.clock(night.endAt)}
          />
        ) : (
          <p className="text-sm text-muted">
            {SOURCE_LABELS[night.source]} fournit les totaux de la nuit, pas son déroulé.
          </p>
        )}
        <SegmentBar className="mt-6" segments={sleepSegments(night)} />
      </Card>
      <Card>
        <CardHeader
          title="Mesures de la nuit"
          description={`Source : ${SOURCE_LABELS[night.source]}`}
        />
        <DataList
          items={[
            { label: 'Coucher', value: format.clock(night.startAt) },
            { label: 'Réveil', value: format.clock(night.endAt) },
            { label: 'Réveils nocturnes', value: night.awakenings ?? 'Non mesurés' },
            {
              label: 'Fréquence cardiaque',
              value: optional(night.averageHeartRate, (value) => format.text('heartRate', value)),
            },
            {
              label: 'Variabilité cardiaque',
              value: optional(day?.hrvMs, (value) => format.text('milliseconds', value)),
            },
            {
              label: 'Fréquence respiratoire',
              value: optional(night.respirationRate, (value) => `${formatNumber(value, 1)} /min`),
            },
            {
              label: 'Saturation en oxygène',
              value: optional(night.oxygenSaturation, (value) => `${value} %`),
            },
            {
              label: 'Siestes',
              value:
                night.napMinutes === null
                  ? 'Non mesurées'
                  : night.napMinutes
                    ? formatMinutes(night.napMinutes)
                    : 'Aucune',
            },
          ]}
        />
      </Card>
    </div>
  );
}

export function SleepView() {
  const { health, format } = useHealth();
  const [date, setDate] = useDay();
  const period = usePeriod('30');
  const { timeZone } = health.profile;
  const night = health.nights.find((item) => item.date === date);
  const nights = inRange(health.nights, period.from, period.to);
  const variability = bedtimeVariability(
    nights.map((item) => minutesOfDay(item.startAt, timeZone)),
  );
  const recent = nights.slice(-14);
  const rows: ChartRow[] = recent.map((item) => ({
    label: formatDay.long(item.date),
    tick: formatDay.short(item.date),
    values: {
      deep: item.minutes.deep / 60,
      light: item.minutes.light / 60,
      rem: item.minutes.rem / 60,
      asleep: item.minutes.asleep / 60,
    },
  }));
  return (
    <>
      <PageHeader title="Sommeil" photo="sleep">
        <DaySwitcher date={date} onChange={setDate} />
      </PageHeader>
      {night ? (
        <NightDetail night={night} />
      ) : (
        <Card>
          <EmptyState title="Nuit non mesurée">
            Aucune source n’a fourni cette nuit. Elle n’est comptée dans aucune moyenne.
          </EmptyState>
        </Card>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 pt-4">
        <h2 className="text-xl font-semibold tracking-tight">Tendances</h2>
        <PeriodPicker period={period} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <MetricCard metric="sleepDuration" from={period.from} to={period.to} isSmoothed />
        <MetricCard metric="sleepScore" from={period.from} to={period.to} isSmoothed />
        <Card>
          <CardHeader title="Phases, 14 dernières nuits mesurées" />
          <TimeChart
            description="Durée des phases de sommeil des 14 dernières nuits de la période"
            rows={rows}
            series={(['deep', 'light', 'rem', 'asleep'] as const)
              .filter(
                (stage) => stage !== 'asleep' || recent.some((item) => item.minutes.asleep > 0),
              )
              .map((stage) => ({
                key: stage,
                label: STAGES[stage].label,
                color: STAGES[stage].color,
                type: 'stacked-bar' as const,
              }))}
            format={(value) => format.text('hours', value)}
            formatTick={(value) => `${formatNumber(value)} h`}
            tickUnit="hours"
          />
        </Card>
        <Card>
          <CardHeader title="Régularité du coucher" description="Calculée par l’application" />
          <Metric value={variability === null ? null : `± ${formatMinutes(variability)}`} />
          <p className="mt-2 text-sm text-muted">
            {variability === null
              ? 'Il faut au moins cinq nuits mesurées.'
              : `Écart type de l’heure de coucher sur ${nights.length} nuits. Plus il est faible, plus vos horaires sont réguliers.`}
          </p>
          <div className="mt-5">
            <DataTable
              caption="Comparaison des dernières nuits"
              rows={recent.slice(-5).reverse()}
              rowKey={(item) => item.date}
              columns={[
                { key: 'date', header: 'Nuit', cell: (item) => formatDay.short(item.date) },
                {
                  key: 'start',
                  header: 'Coucher',
                  align: 'right',
                  cell: (item) => format.clock(item.startAt),
                },
                {
                  key: 'end',
                  header: 'Réveil',
                  align: 'right',
                  cell: (item) => format.clock(item.endAt),
                },
                {
                  key: 'duration',
                  header: 'Durée',
                  align: 'right',
                  cell: (item) => formatMinutes(sleepMinutes(item)),
                },
              ]}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
