'use client';

import {
  activityTotals,
  addDays,
  diffDays,
  eachDay,
  inRange,
  secondsPerKilometer,
  startOfWeek,
} from '@health/analytics';
import type { Activity, Sport } from '@health/types';
import {
  Button,
  CalendarHeatmap,
  Card,
  CardHeader,
  DataList,
  Disclosure,
  EmptyState,
  Metric,
  SelectField,
} from '@health/ui';
import Link from 'next/link';
import { useState } from 'react';
import { ActivityRow, ZoneBar } from '@/components/activity-parts';
import { MetricCard } from '@/components/metric-chart';
import { PageHeader } from '@/components/page-header';
import { PeriodPicker, usePeriod } from '@/components/period-picker';
import { useHealth } from '@/data/provider';
import { formatDay, formatMinutes, formatNumber, SPORT_LABELS } from '@/lib/format';

const PAGE_SIZE = 6;

function Calendar() {
  const { health } = useHealth();
  const { today } = health;
  const start = startOfWeek(addDays(today, -364));
  const loads = new Map(health.days.map((day) => [day.date, day.trainingLoad]));
  const weeks = Array.from({ length: Math.floor(diffDays(start, today) / 7) + 1 }, (_, index) => {
    const monday = addDays(start, index * 7);
    const days = eachDay(monday, addDays(monday, 6));
    const firstOfMonth = days.find((day) => day.endsWith('-01'));
    return {
      key: monday,
      month: firstOfMonth ? formatDay.monthShort(firstOfMonth).slice(0, 4) : null,
      days: days.map((day) => {
        const load = loads.get(day) ?? null;
        return {
          key: day,
          label: `${formatDay.long(day)} : ${load === null ? 'non mesuré' : load ? `charge ${load}` : 'repos'}`,
          level: day > today ? null : !load ? 0 : Math.min(5, 1 + Math.floor(load / 60)),
        };
      }),
    };
  });
  return (
    <Card>
      <CardHeader
        title="Calendrier des entraînements"
        description="Charge quotidienne sur un an, plus foncée quand elle augmente"
      />
      <CalendarHeatmap description="Charge d’entraînement quotidienne sur un an" weeks={weeks} />
    </Card>
  );
}

function Records() {
  const { health, format } = useHealth();
  const best = (items: Activity[], pick: (item: Activity) => number | null, isLowest = false) =>
    items.reduce<Activity | null>((top, item) => {
      const [value, current] = [pick(item), top && pick(top)];
      if (value === null) return top;
      return current === null || (isLowest ? value < current : value > current) ? item : top;
    }, null);
  const runs = health.activities.filter(
    (activity) => activity.sport === 'run' && (activity.distanceMeters ?? 0) >= 5000,
  );
  const records = [
    {
      label: 'Plus longue distance',
      activity: best(health.activities, (item) => item.distanceMeters),
      show: (item: Activity) => format.text('kilometers', item.distanceMeters! / 1000),
    },
    {
      label: 'Plus grand dénivelé',
      activity: best(health.activities, (item) => item.elevationGainMeters),
      show: (item: Activity) => format.text('meters', item.elevationGainMeters!),
    },
    {
      label: 'Meilleure allure en course, 5 km et plus',
      activity: best(runs, secondsPerKilometer, true),
      show: (item: Activity) => format.pace(secondsPerKilometer(item)!),
    },
    {
      label: 'Charge la plus élevée',
      activity: best(health.activities, (item) => item.trainingLoad),
      show: (item: Activity) => formatNumber(item.trainingLoad!),
    },
  ];
  return (
    <Card>
      <CardHeader title="Records personnels" description="Sur les données disponibles" />
      <DataList
        items={records.flatMap(({ label, activity, show }) =>
          activity
            ? [
                {
                  label,
                  hint: formatDay.medium(activity.date),
                  value: (
                    <Link href={`/activite/${activity.id}`} className="text-forest hover:underline">
                      {show(activity)}
                    </Link>
                  ),
                },
              ]
            : [],
        )}
      />
    </Card>
  );
}

export function ActivitiesView() {
  const { health, format } = useHealth();
  const period = usePeriod('90');
  const [sport, setSport] = useState<Sport | 'all'>('all');
  const [shown, setShown] = useState(PAGE_SIZE);
  const inPeriod = inRange(health.activities, period.from, period.to);
  const activities = inPeriod.filter((activity) => sport === 'all' || activity.sport === sport);
  const totals = activityTotals(activities);
  const zones = [0, 1, 2, 3, 4].map((index) =>
    activities.reduce((total, item) => total + (item.zoneSeconds?.[index] ?? 0), 0),
  );
  const vo2 = health.activities.find(
    (activity) => activity.vo2Max !== null && activity.date <= period.to,
  );
  const sports = [...new Set(health.activities.map((activity) => activity.sport))];
  return (
    <>
      <PageHeader title="Activité & Sport" photo="sport">
        <PeriodPicker period={period} />
        <div className="w-48">
          <SelectField
            label="Discipline"
            value={sport}
            options={[
              { value: 'all', label: 'Toutes' },
              ...sports.map((value) => ({ value, label: SPORT_LABELS[value] })),
            ]}
            onChange={(event) => {
              setSport(event.target.value as Sport | 'all');
              setShown(PAGE_SIZE);
            }}
          />
        </div>
      </PageHeader>

      <Card>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          {[
            { label: 'Séances', value: formatNumber(totals.count), unit: '' },
            { label: 'Durée', value: formatMinutes(totals.durationSeconds / 60), unit: '' },
            { label: 'Distance', ...format.quantity('kilometers', totals.distanceMeters / 1000) },
            { label: 'Dénivelé', ...format.quantity('meters', totals.elevationGainMeters) },
          ].map((item) => (
            <div key={item.label}>
              <dt className="text-sm text-muted">{item.label}</dt>
              <dd>
                <Metric value={item.value} unit={item.unit} />
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card>
        <CardHeader
          title="Historique"
          description={`${activities.length} séances, doublons entre sources regroupés`}
        />
        {activities.length ? (
          <>
            <div className="divide-y divide-line">
              {activities.slice(0, shown).map((activity) => (
                <ActivityRow key={activity.id} activity={activity} format={format} />
              ))}
            </div>
            {shown < activities.length && (
              <Button
                variant="secondary"
                className="mt-4 w-full"
                onClick={() => setShown(shown + PAGE_SIZE)}
              >
                Afficher plus de séances
              </Button>
            )}
          </>
        ) : (
          <EmptyState title="Aucune séance">
            Élargissez la période ou changez de discipline.
          </EmptyState>
        )}
      </Card>
      <Disclosure title="Tendances" description="Temps de sport, charge et zones cardiaques">
        <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
          <MetricCard metric="trainingMinutes" from={period.from} to={period.to} />
          <MetricCard metric="trainingLoad" from={period.from} to={period.to} />
          <Card>
            <CardHeader title="Zones cardiaques" description="Temps cumulé" />
            {zones.some(Boolean) ? (
              <ZoneBar zones={zones} />
            ) : (
              <p className="text-sm text-muted">Aucune mesure sur cette période.</p>
            )}
          </Card>
          <Card>
            <CardHeader title="VO₂ max estimée" description="Dernière valeur de votre montre" />
            <Metric value={vo2 ? formatNumber(vo2.vo2Max!, 1) : null} />
          </Card>
        </div>
      </Disclosure>
      <Disclosure
        title="Records et calendrier"
        description="Vos meilleures séances et l’année écoulée"
      >
        <Records />
        <Calendar />
      </Disclosure>
    </>
  );
}
