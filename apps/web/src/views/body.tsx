'use client';

import {
  ageOn,
  bodyMassIndex,
  inRange,
  linearTrend,
  restingMetabolicRate,
  zonedTimeToInstant,
} from '@health/analytics';
import {
  Button,
  Card,
  CardHeader,
  DataList,
  DataTable,
  Dialog,
  Disclosure,
  EmptyState,
  IconButton,
  Metric,
  MoreDetails,
  Notice,
  TextField,
  useToast,
} from '@health/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { MetricCard } from '@/components/metric-chart';
import { PageHeader } from '@/components/page-header';
import { PeriodPicker, usePeriod } from '@/components/period-picker';
import type { Tape } from '@/data/health';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { comparableSeries } from '@/features/metrics';
import { formatDay, formatNumber, SOURCE_LABELS, WEEKS_PER_MONTH } from '@/lib/format';
import { parseNumber } from '@/lib/parse';

const TAPES = [
  ['waistCm', 'Taille'],
  ['chestCm', 'Poitrine'],
  ['armCm', 'Bras'],
  ['thighCm', 'Cuisse'],
] as const satisfies [keyof Tape, string][];

function TapeForm({ onClose }: { onClose: () => void }) {
  const { health } = useHealth();
  const toast = useToast();
  const [error, setError] = useState<string>();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? '').trim();
    const values = TAPES.map(([key]) => (read(key) ? parseNumber(read(key)) : null));
    const isInvalid = TAPES.some(
      ([key], index) =>
        read(key) && (values[index] == null || values[index] < 10 || values[index] > 250),
    );
    if (isInvalid || values.every((value) => value === null)) {
      setError('Saisissez au moins une mesure, entre 10 et 250 cm.');
      return;
    }
    const [waistCm, chestCm, armCm, thighCm] = values as [
      number | null,
      number | null,
      number | null,
      number | null,
    ];
    updateEntries((current) => ({
      tapes: [
        ...current.tapes,
        { id: createId(), date: read('date') || health.today, waistCm, chestCm, armCm, thighCm },
      ].sort((a, b) => b.date.localeCompare(a.date)),
    }));
    toast('Mensurations enregistrées');
    onClose();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField
        label="Date"
        name="date"
        type="date"
        defaultValue={health.today}
        max={health.today}
      />
      <div className="grid grid-cols-2 gap-3">
        {TAPES.map(([key, label]) => (
          <TextField key={key} label={`${label} (cm)`} name={key} inputMode="decimal" />
        ))}
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex justify-end">
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  );
}

function WeighingForm({ onClose }: { onClose: () => void }) {
  const { health } = useHealth();
  const toast = useToast();
  const [errors, setErrors] = useState<{ weight?: string; fat?: string }>({});
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? '').trim();
    const weightKg = parseNumber(read('weight'));
    const bodyFatPercent = read('fat') ? parseNumber(read('fat')) : null;
    const next = {
      weight:
        weightKg === null || weightKg < 20 || weightKg > 400
          ? 'Indiquez un poids de 20 à 400 kg.'
          : undefined,
      fat:
        read('fat') && (bodyFatPercent === null || bodyFatPercent < 2 || bodyFatPercent > 75)
          ? 'Indiquez un pourcentage de 2 à 75.'
          : undefined,
    };
    setErrors(next);
    if (next.weight || next.fat) return;
    const date = read('date') || health.today;
    const [hours = 12, minutes = 0] = read('time').split(':').map(Number);
    const weighing = {
      id: createId(),
      date,
      measuredAt: zonedTimeToInstant(date, hours * 60 + minutes, health.profile.timeZone),
      source: 'manual' as const,
      weightKg: weightKg!,
      bodyFatPercent,
      muscleMassKg: null,
      waterPercent: null,
      boneMassKg: null,
      visceralFat: null,
    };
    updateEntries((current) => ({ weighings: [...current.weighings, weighing] }));
    toast('Pesée enregistrée');
    onClose();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Date"
          name="date"
          type="date"
          defaultValue={health.today}
          max={health.today}
        />
        <TextField label="Heure" name="time" type="time" defaultValue="08:00" />
        <TextField label="Poids (kg)" name="weight" inputMode="decimal" error={errors.weight} />
        <TextField
          label="Masse grasse (%)"
          name="fat"
          inputMode="decimal"
          error={errors.fat}
          hint="Facultatif"
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  );
}

export function BodyView() {
  const { health, entries, format } = useHealth();
  const toast = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [isWeighing, setIsWeighing] = useState(false);
  const period = usePeriod('90');
  const { profile, today } = health;
  const latest = health.body.at(-1);
  const trend = linearTrend(inRange(comparableSeries(health, 'weight'), period.from, period.to));
  const weighButton = (
    <Button onClick={() => setIsWeighing(true)}>
      <Plus className="size-4" aria-hidden />
      Ajouter une pesée
    </Button>
  );
  const weighDialog = (
    <Dialog title="Ajouter une pesée" isOpen={isWeighing} onClose={() => setIsWeighing(false)}>
      <WeighingForm onClose={() => setIsWeighing(false)} />
    </Dialog>
  );
  if (!latest) {
    return (
      <>
        <PageHeader title="Composition corporelle" />
        <Card>
          <EmptyState title="Aucune pesée" action={weighButton}>
            Importez l’historique de votre balance, ou notez une première pesée à la main.
          </EmptyState>
        </Card>
        {weighDialog}
      </>
    );
  }
  const fatKg =
    latest.bodyFatPercent === null ? null : (latest.weightKg * latest.bodyFatPercent) / 100;
  const optional = (value: number | null, show: (value: number) => string) =>
    value === null ? 'Non mesuré' : show(value);
  return (
    <>
      <PageHeader title="Composition corporelle">
        <PeriodPicker period={period} />
        {weighButton}
      </PageHeader>
      {weighDialog}
      <div className="grid items-start gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Dernière pesée"
            description={`${SOURCE_LABELS[latest.source]}, ${format.dateTime(latest.measuredAt)}`}
            action={
              latest.id && (
                <IconButton
                  label="Supprimer cette pesée"
                  onClick={() => {
                    updateEntries((current) => ({
                      weighings: current.weighings.filter((item) => item.id !== latest.id),
                    }));
                    toast('Pesée supprimée');
                  }}
                >
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              )
            }
          />
          <p className="mb-5">
            <Metric {...format.quantity('mass', latest.weightKg)} size="lg" />
          </p>
          <DataList
            items={[
              {
                label: 'Masse grasse',
                value: optional(
                  latest.bodyFatPercent,
                  (value) => `${format.text('percent', value)}, ${format.text('mass', fatKg!)}`,
                ),
              },
              {
                label: 'Masse musculaire',
                value: optional(latest.muscleMassKg, (value) => format.text('mass', value)),
              },
            ]}
          />
          <MoreDetails title="Toutes les mesures">
            <DataList
              items={[
                {
                  label: 'IMC',
                  value: formatNumber(bodyMassIndex(latest.weightKg, profile.heightCm), 1),
                  hint: 'Calculé, ne distingue pas muscle et graisse',
                },
                {
                  label: 'Masse maigre',
                  value: optional(fatKg, (value) => format.text('mass', latest.weightKg - value)),
                },
                {
                  label: 'Eau corporelle',
                  value: optional(latest.waterPercent, (value) => format.text('percent', value)),
                },
                {
                  label: 'Masse osseuse',
                  value: optional(latest.boneMassKg, (value) => format.text('mass', value)),
                },
                {
                  label: 'Graisse viscérale',
                  value: optional(latest.visceralFat, formatNumber),
                  hint: 'Indice du fabricant',
                },
                {
                  label: 'Métabolisme de base',
                  value: format.text(
                    'energy',
                    restingMetabolicRate(
                      latest.weightKg,
                      profile.heightCm,
                      ageOn(profile.birthDate, today),
                      profile.sex,
                    ),
                  ),
                  hint: 'Estimé, Mifflin-St Jeor',
                },
              ]}
            />
          </MoreDetails>
        </Card>
        <div className="space-y-4">
          <MetricCard metric="weight" from={period.from} to={period.to} isSmoothed height={280} />
          <Card>
            <CardHeader
              title="Tendance du poids"
              description="Régression sur la période affichée"
            />
            <p className="text-lg font-semibold">
              {!trend
                ? 'Pas assez de pesées pour une tendance'
                : trend.isSignificant
                  ? `${format.delta('mass', trend.perWeek * WEEKS_PER_MONTH)} par mois`
                  : 'Poids stable'}
            </p>
            <p className="mt-1 text-sm text-muted">
              {trend &&
                `Marge de ± ${format.text('mass', trend.marginPerWeek * WEEKS_PER_MONTH)}, d’après ${trend.samples} pesées. `}
              Un écart de 1 à 2 kg d’un jour à l’autre vient surtout de l’eau, des repas et de
              l’heure de pesée.
            </p>
          </Card>
        </div>
      </div>
      <Disclosure
        title="Graisse et muscle"
        description="Évolution sur la période et limites de la balance"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <MetricCard metric="bodyFat" from={period.from} to={period.to} isSmoothed />
          <MetricCard metric="muscleMass" from={period.from} to={period.to} isSmoothed />
        </div>
        <Notice title="Limites de l’impédancemétrie">
          La balance mesure une résistance électrique et en déduit la composition par une formule
          propre au fabricant. Comparez seulement des pesées du même appareil, dans les mêmes
          conditions.
        </Notice>
      </Disclosure>
      <Disclosure title="Mensurations" description="Tour de taille, poitrine, bras et cuisse">
        <Card>
          <CardHeader
            title="Vos mesures au mètre ruban"
            action={
              <Button size="sm" onClick={() => setIsAdding(true)}>
                <Plus className="size-4" aria-hidden />
                Ajouter
              </Button>
            }
          />
          {entries.tapes.length ? (
            <DataTable
              caption="Mensurations"
              rows={entries.tapes}
              rowKey={(row) => row.id}
              columns={[
                { key: 'date', header: 'Date', cell: (row) => formatDay.medium(row.date) },
                ...TAPES.map(([key, label]) => ({
                  key,
                  header: label,
                  align: 'right' as const,
                  cell: (row: Tape) =>
                    row[key] === null ? 'Absent' : `${formatNumber(row[key], 1)} cm`,
                })),
                {
                  key: 'delete',
                  header: '',
                  align: 'right' as const,
                  cell: (row: Tape) => (
                    <IconButton
                      label={`Supprimer les mensurations du ${formatDay.medium(row.date)}`}
                      onClick={() => {
                        updateEntries((current) => ({
                          tapes: current.tapes.filter((item) => item.id !== row.id),
                        }));
                        toast('Mensurations supprimées');
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </IconButton>
                  ),
                },
              ]}
            />
          ) : (
            <EmptyState title="Aucune mensuration">
              Le tour de taille complète utilement la balance.
            </EmptyState>
          )}
          <p className="mt-4 text-xs text-muted">
            Les photos de progression attendront un stockage chiffré.
          </p>
        </Card>
      </Disclosure>
      <Dialog title="Ajouter des mensurations" isOpen={isAdding} onClose={() => setIsAdding(false)}>
        <TapeForm onClose={() => setIsAdding(false)} />
      </Dialog>
    </>
  );
}
