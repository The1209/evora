'use client';

import { estimateRecovery, loadRatio, type RecoveryFactor } from '@health/analytics';
import {
  Badge,
  Card,
  CardHeader,
  DataList,
  EmptyState,
  Metric,
  PersonalRange,
  RatingField,
} from '@health/ui';
import { DaySwitcher, useDay } from '@/components/day-switcher';
import { MetricCard } from '@/components/metric-chart';
import { PageHeader } from '@/components/page-header';
import { PeriodPicker, usePeriod } from '@/components/period-picker';
import type { Feeling } from '@/data/health';
import { updateEntries, useHealth } from '@/data/provider';
import { metricSource } from '@/features/metrics';
import { RECOVERY_TEXT } from '@/features/reports';
import { formatMinutes, formatNumber } from '@/lib/format';

const FACTORS: Record<RecoveryFactor['key'], { label: string; show: (value: number) => string }> = {
  hrv: { label: 'Variabilité cardiaque', show: (value) => `${formatNumber(value)} ms` },
  restingHeartRate: {
    label: 'Fréquence cardiaque au repos',
    show: (value) => `${formatNumber(value)} bpm`,
  },
  sleep: { label: 'Durée du sommeil', show: formatMinutes },
  load: { label: 'Charge 7 jours / 28 jours', show: (value) => formatNumber(value, 2) },
};

const EMPTY_FEELING: Feeling = {
  energy: null,
  fatigue: null,
  motivation: null,
  soreness: null,
  stress: null,
  mood: null,
};

const SCALES: { key: keyof Feeling; label: string; low: string; high: string }[] = [
  { key: 'energy', label: 'Énergie', low: 'Très faible', high: 'Excellente' },
  { key: 'fatigue', label: 'Fatigue', low: 'Aucune', high: 'Extrême' },
  { key: 'motivation', label: 'Motivation', low: 'Très faible', high: 'Très forte' },
  { key: 'soreness', label: 'Douleurs musculaires', low: 'Aucune', high: 'Intenses' },
  { key: 'stress', label: 'Stress', low: 'Aucun', high: 'Très élevé' },
  { key: 'mood', label: 'Humeur', low: 'Très basse', high: 'Très bonne' },
];

export function RecoveryView() {
  const { health, entries } = useHealth();
  const [date, setDate] = useDay();
  const period = usePeriod('30');
  const recovery = estimateRecovery(health.days, health.nights, date);
  const day = health.days.find((item) => item.date === date)!;
  const ratio = loadRatio(health.days, date);
  const feeling = entries.feelings[date] ?? EMPTY_FEELING;
  return (
    <>
      <PageHeader title="Récupération" photo="recovery">
        <DaySwitcher date={date} onChange={setDate} />
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Récupération estimée"
            description="Calcul de l’application, sans valeur médicale"
          />
          {recovery ? (
            <>
              <div className="flex items-end justify-between gap-4">
                <Metric value={String(recovery.score)} unit="/ 100" size="lg" />
                <Badge tone={recovery.level === 'low' ? 'caution' : 'positive'}>
                  {RECOVERY_TEXT[recovery.level].label}
                </Badge>
              </div>
              <p className="mt-3 text-sm">{RECOVERY_TEXT[recovery.level].advice}</p>
              <ul className="mt-6 space-y-5">
                {recovery.factors.map((factor) => {
                  const { label, show } = FACTORS[factor.key];
                  return (
                    <li key={factor.key}>
                      <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                        <span>{label}</span>
                        <span className="text-right tabular-nums">
                          <strong className="font-semibold">{show(factor.value)}</strong>
                          <span className="text-muted"> pour {show(factor.baseline)}</span>
                        </span>
                      </div>
                      <PersonalRange
                        value={factor.score}
                        low={30}
                        high={70}
                        label={`${label} : contribution de ${formatNumber(factor.score)} sur 100, 50 correspondant à l’habitude`}
                      />
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 text-xs text-muted">
                À droite de la zone verte : plus favorable que d’habitude.
              </p>
            </>
          ) : (
            <EmptyState title="Récupération non estimable">
              Il faut la mesure de la nuit et au moins 14 jours d’historique.
            </EmptyState>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Votre ressenti"
            description="Enregistré dans votre compte, sans influence sur l’estimation"
          />
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {SCALES.map((scale) => (
              <RatingField
                key={scale.key}
                label={scale.label}
                low={scale.low}
                high={scale.high}
                value={feeling[scale.key]}
                onChange={(value) =>
                  updateEntries((current) => ({
                    feelings: {
                      ...current.feelings,
                      [date]: { ...EMPTY_FEELING, ...current.feelings[date], [scale.key]: value },
                    },
                  }))
                }
              />
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Mesures du jour"
            description={`Source : ${metricSource(health, 'stress')}`}
          />
          <DataList
            items={[
              {
                label: 'Stress',
                value: day.stress === null ? 'Non mesuré' : `${day.stress} / 100`,
              },
              { label: 'Body Battery au plus haut', value: day.bodyBatteryMax ?? 'Non mesurée' },
              { label: 'Body Battery au plus bas', value: day.bodyBatteryMin ?? 'Non mesurée' },
              {
                label: 'Charge du jour',
                value: day.trainingLoad ?? 'Non mesurée',
                hint: 'Calculée selon la méthode d’Edwards',
              },
              {
                label: 'Charge 7 jours / 28 jours',
                value: ratio === null ? 'Non calculable' : formatNumber(ratio, 2),
              },
            ]}
          />
        </Card>
        <Card>
          <CardHeader title="Comment est calculée l’estimation" />
          <div className="space-y-3 text-sm">
            <p>
              Chaque mesure du jour est comparée à vos 42 jours précédents. Elle vaut 50 quand elle
              correspond à votre habitude, davantage quand elle est plus favorable.
            </p>
            <p>
              Poids : variabilité cardiaque 40 %, fréquence au repos 25 %, sommeil 25 %, charge
              récente 10 %. Une mesure absente est retirée et les autres poids sont redistribués.
            </p>
            <p className="text-muted">
              Ces poids sont un choix de conception. Ils ne proviennent pas d’une validation
              clinique.
            </p>
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 pt-4">
        <h2 className="text-xl font-semibold tracking-tight">Tendances</h2>
        <PeriodPicker period={period} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {(['recovery', 'hrv', 'restingHeartRate', 'stress'] as const).map((metric) => (
          <MetricCard key={metric} metric={metric} from={period.from} to={period.to} isSmoothed />
        ))}
      </div>
    </>
  );
}
