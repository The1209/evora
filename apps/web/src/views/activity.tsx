'use client';

import { computeSplits, secondsPerKilometer } from '@health/analytics';
import type { Activity, ActivitySample } from '@health/types';
import {
  Badge,
  Card,
  CardHeader,
  DataList,
  DataTable,
  Disclosure,
  EmptyState,
  Metric,
  Notice,
  SERIES_COLORS,
  TextArea,
  TimeChart,
} from '@health/ui';
import { useEffect, useState } from 'react';
import { ActivityRow, RouteTrace, ZoneBar } from '@/components/activity-parts';
import { PageHeader } from '@/components/page-header';
import { updateEntries, useHealth } from '@/data/provider';
import { getActivitySamples } from '@/data/repository';
import { activityReport } from '@/features/reports';
import { formatDay, formatMinutes, formatNumber, SOURCE_LABELS, SPORT_LABELS } from '@/lib/format';

function SampleChart({
  title,
  samples,
  pick,
  format,
  distance,
  color,
  type,
}: {
  title: string;
  samples: ActivitySample[];
  pick: (sample: ActivitySample) => number | null;
  format: (value: number) => string;
  distance: (meters: number) => string;
  color: string;
  type: 'line' | 'area';
}) {
  return (
    <Card>
      <CardHeader title={title} />
      <TimeChart
        description={`${title} selon la distance`}
        height={180}
        series={[{ key: 'value', label: title, color, type }]}
        rows={samples.map((sample) => ({
          label: `${distance(sample.distanceMeters)}, ${formatMinutes(sample.elapsedSeconds / 60)}`,
          tick: distance(sample.distanceMeters),
          values: { value: pick(sample) },
        }))}
        format={format}
        formatTick={(value) => formatNumber(value)}
      />
    </Card>
  );
}

const NO_SAMPLES: ActivitySample[] = [];

function useSamples(activity: Activity | undefined) {
  const [state, setState] = useState<{ id: string; samples: ActivitySample[] | null }>();
  useEffect(() => {
    if (!activity) return;
    let isCurrent = true;
    getActivitySamples(activity)
      .catch(() => null)
      .then((samples) => isCurrent && setState({ id: activity.id, samples }));
    return () => {
      isCurrent = false;
    };
  }, [activity]);
  const current = state?.id === activity?.id ? state : undefined;
  return { samples: current?.samples ?? NO_SAMPLES, hasFailed: current?.samples === null };
}

export function ActivityView({ id }: { id: string }) {
  const { health, entries, format } = useHealth();
  const activity = health.activities.find((item) => item.id === id);
  const { samples, hasFailed } = useSamples(activity);
  if (!activity) {
    return (
      <>
        <PageHeader
          title="Activité introuvable"
          back={{ href: '/activite', label: 'Activité & Sport' }}
        />
        <Card>
          <EmptyState title="Cette activité n’existe pas ou n’est plus dans l’historique" />
        </Card>
      </>
    );
  }
  const report = activityReport(health, activity, format);
  const pace = secondsPerKilometer(activity);
  const isFootSport = ['run', 'trail', 'hike', 'walk'].includes(activity.sport);
  const lap = activity.sport === 'ride' ? 5000 : activity.sport === 'swim' ? 200 : 1000;
  const splits = computeSplits(samples, lap);
  const kilometers = (meters: number) => format.text('kilometers', meters / 1000);
  const facts = [
    { label: 'Durée', value: formatMinutes(activity.durationSeconds / 60), unit: '' },
    activity.distanceMeters && {
      label: 'Distance',
      ...format.quantity('kilometers', activity.distanceMeters / 1000),
    },
    activity.elevationGainMeters && {
      label: 'Dénivelé positif',
      ...format.quantity('meters', activity.elevationGainMeters),
    },
    pace && {
      label: isFootSport ? 'Allure moyenne' : 'Vitesse moyenne',
      value: isFootSport ? format.pace(pace) : format.speed(1000 / pace),
      unit: '',
    },
    activity.averageHeartRate && {
      label: 'Fréquence moyenne',
      value: String(activity.averageHeartRate),
      unit: 'bpm',
    },
    activity.maxHeartRate && {
      label: 'Fréquence maximale',
      value: String(activity.maxHeartRate),
      unit: 'bpm',
    },
    activity.activeKcal && {
      label: 'Énergie active',
      ...format.quantity('energy', activity.activeKcal),
    },
    activity.trainingLoad !== null && {
      label: 'Charge (Edwards)',
      value: String(activity.trainingLoad),
      unit: 'pts',
    },
  ].filter((item) => !!item);
  return (
    <>
      <PageHeader
        title={activity.title}
        description={`${SPORT_LABELS[activity.sport]}, ${formatDay.long(activity.date)} à ${format.clock(activity.startAt)}`}
        back={{ href: '/activite', label: 'Activité & Sport' }}
      />
      <Card>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-sm text-muted">{fact.label}</dt>
              <dd>
                <Metric value={fact.value} unit={fact.unit} />
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={report.headline} description="Analyse par règles de calcul, sans IA" />
          <ul className="space-y-2 text-sm">
            {report.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
          {report.records.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {report.records.map((record) => (
                <Badge key={record} tone="positive">
                  Record : {record.toLowerCase()}
                </Badge>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader
            title="Zones cardiaques"
            description={`Pour un maximum de ${health.profile.maxHeartRate} bpm`}
          />
          {activity.zoneSeconds ? (
            <ZoneBar zones={activity.zoneSeconds} />
          ) : (
            <p className="text-sm text-muted">Non mesurées.</p>
          )}
        </Card>
      </div>

      {hasFailed && (
        <Notice tone="danger" title="Le détail de la séance n’a pas pu être chargé">
          Rechargez la page pour réessayer.
        </Notice>
      )}
      {samples.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {samples.some((sample) => sample.x || sample.y) && (
            <Card>
              <CardHeader
                title="Tracé"
                description="Sans fond de carte, pour ne transmettre aucune position à un tiers"
              />
              <RouteTrace
                samples={samples}
                label={`Tracé de l’activité, ${kilometers(activity.distanceMeters!)}`}
              />
            </Card>
          )}
          {samples.some((sample) => sample.heartRate !== null) && (
            <SampleChart
              title="Fréquence cardiaque"
              samples={samples}
              pick={(sample) => sample.heartRate}
              format={(value) => format.text('heartRate', value)}
              distance={kilometers}
              type="line"
              color={SERIES_COLORS[3]}
            />
          )}
        </div>
      )}
      {samples.length > 0 && (
        <Disclosure title="Altitude et tours" description="Profil et temps par tour">
          <div className="grid gap-4 lg:grid-cols-2">
            {samples.some((sample) => sample.altitudeMeters !== null) && (
              <SampleChart
                title="Altitude"
                samples={samples}
                pick={(sample) => sample.altitudeMeters}
                format={(value) => format.text('meters', value)}
                distance={kilometers}
                type="area"
                color={SERIES_COLORS[0]}
              />
            )}
            <Card>
              <CardHeader title={`Tours de ${lap >= 1000 ? `${lap / 1000} km` : `${lap} m`}`} />
              <div className="max-h-72 overflow-y-auto">
                <DataTable
                  caption="Tours"
                  rows={splits}
                  rowKey={(split) => String(split.index)}
                  columns={[
                    { key: 'index', header: 'Tour', cell: (split) => split.index },
                    {
                      key: 'time',
                      header: 'Temps',
                      align: 'right',
                      cell: (split) =>
                        `${Math.floor(split.durationSeconds / 60)}:${String(Math.floor(split.durationSeconds % 60)).padStart(2, '0')}`,
                    },
                    {
                      key: 'speed',
                      header: isFootSport ? 'Allure' : 'Vitesse',
                      align: 'right',
                      cell: (split) => {
                        const seconds = split.durationSeconds / (split.distanceMeters / 1000);
                        return isFootSport ? format.pace(seconds) : format.speed(1000 / seconds);
                      },
                    },
                    {
                      key: 'heart',
                      header: 'Cœur',
                      align: 'right',
                      cell: (split) =>
                        split.averageHeartRate === null
                          ? 'Absent'
                          : format.text('heartRate', split.averageHeartRate),
                    },
                    {
                      key: 'gain',
                      header: 'D+',
                      align: 'right',
                      cell: (split) => format.text('meters', split.elevationGainMeters),
                    },
                  ]}
                />
              </div>
            </Card>
          </div>
        </Disclosure>
      )}

      <Disclosure
        title="Comparaison et notes"
        description="Séances proches, notes personnelles et provenance"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Séances comparables"
              description="Même sport, durée proche, 120 derniers jours"
            />
            {report.similar.length ? (
              report.similar
                .slice(0, 5)
                .map((item) => <ActivityRow key={item.id} activity={item} format={format} />)
            ) : (
              <p className="text-sm text-muted">Aucune séance comparable.</p>
            )}
          </Card>
          <Card>
            <CardHeader title="Notes et provenance" />
            <TextArea
              label="Notes personnelles"
              hint="Enregistrées automatiquement dans votre compte."
              value={entries.notes[activity.id] ?? ''}
              maxLength={2000}
              onChange={(event) =>
                updateEntries((current) => ({
                  notes: { ...current.notes, [activity.id]: event.target.value },
                }))
              }
            />
            <div className="mt-5">
              <DataList
                items={[
                  { label: 'Source retenue', value: SOURCE_LABELS[activity.source] },
                  {
                    label: 'Doublons écartés',
                    value:
                      activity.duplicateSources.map((source) => SOURCE_LABELS[source]).join(', ') ||
                      'Aucun',
                  },
                  { label: 'Météo', value: 'Non fournie' },
                ]}
              />
            </div>
          </Card>
        </div>
      </Disclosure>
    </>
  );
}
