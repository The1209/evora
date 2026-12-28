'use client';

import { weightGoalWarning } from '@health/analytics';
import type { Goal, GoalCadence, MetricId } from '@health/types';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataList,
  Dialog,
  EmptyState,
  IconButton,
  Notice,
  ProgressBar,
  SelectField,
  SERIES_COLORS,
  TextField,
  TimeChart,
  useToast,
} from '@health/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { rowLabel } from '@/components/metric-chart';
import { PageHeader } from '@/components/page-header';
import { isUserEntry } from '@/data/health';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import {
  CADENCE_LABELS,
  evaluateGoal,
  GOAL_CHOICES,
  goalTitle,
  type GoalStatus,
} from '@/features/goals';
import { latestUpTo, METRICS } from '@/features/metrics';
import { formatDay, tickUnit, type Formatter } from '@/lib/format';
import { parseNumber } from '@/lib/parse';

const WARNINGS = {
  'target-too-low':
    'Cette cible correspond à un IMC inférieur à 18,5, sous le seuil de corpulence normale. Choisissez une cible plus haute ou parlez-en à un médecin.',
  'pace-too-fast':
    'Ce rythme dépasse 1 % du poids par semaine. Repoussez l’échéance pour rester prudent.',
};

function projectionText(status: GoalStatus): string | null {
  const { projection } = status;
  if (!projection || projection.status === 'reached') return null;
  if (projection.status === 'uncertain') return 'Tendance trop incertaine pour estimer une date.';
  return projection.latest
    ? `Si la tendance se maintient, entre le ${formatDay.medium(projection.earliest)} et le ${formatDay.medium(projection.latest)}.`
    : `Si la tendance se maintient, pas avant le ${formatDay.medium(projection.earliest)}.`;
}

function GoalCard({ goal, format }: { goal: Goal; format: Formatter }) {
  const { health } = useHealth();
  const toast = useToast();
  const status = evaluateGoal(health, goal);
  const { quantity } = METRICS[goal.metric];
  const show = (value: number | null) =>
    value === null ? 'Non mesuré' : format.text(quantity, value);
  const projection = projectionText(status);
  const aggregation = goal.cadence === 'monthly' ? 'month' : 'week';
  return (
    <Card>
      <CardHeader
        title={goalTitle(goal)}
        description={CADENCE_LABELS[goal.cadence]}
        action={
          <div className="flex items-center gap-1">
            {status.isReached && <Badge tone="positive">Atteint</Badge>}
            <IconButton
              label={`Supprimer l’objectif : ${goalTitle(goal)}`}
              onClick={() => {
                updateEntries((current) =>
                  isUserEntry(goal)
                    ? { goals: current.goals.filter((item) => item.id !== goal.id) }
                    : { dismissedGoals: [...current.dismissedGoals, goal.id] },
                );
                toast('Objectif supprimé');
              }}
            >
              <Trash2 className="size-4" aria-hidden />
            </IconButton>
          </div>
        }
      />
      <p className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-2xl font-semibold tracking-tight">{show(status.current)}</span>
        <span className="text-sm text-muted">Cible : {show(goal.target)}</span>
      </p>
      <ProgressBar value={status.progress} label={`Progression : ${goalTitle(goal)}`} />
      <div className="mt-4">
        <DataList
          items={[
            ...(goal.startValue === null
              ? []
              : [{ label: 'Valeur initiale', value: show(goal.startValue) }]),
            { label: 'Depuis le', value: formatDay.medium(goal.startDate) },
            {
              label: 'Échéance',
              value: goal.deadline ? formatDay.medium(goal.deadline) : 'Sans échéance',
            },
          ]}
        />
      </div>
      {projection && <p className="mt-3 text-sm">{projection}</p>}
      <div className="mt-4">
        <TimeChart
          description={`Historique de l’objectif ${goalTitle(goal)}`}
          rows={status.history.map((point) => ({
            label: rowLabel(point.date, aggregation),
            tick:
              aggregation === 'month'
                ? formatDay.monthShort(point.date)
                : formatDay.short(point.date),
            values: { value: point.value },
          }))}
          series={[
            {
              key: 'value',
              label: goalTitle(goal),
              color: SERIES_COLORS[0],
              type: goal.cadence === 'trend' || goal.cadence === 'daily' ? 'line' : 'bar',
            },
          ]}
          format={(value) => format.text(quantity, value)}
          formatTick={(value) => format.quantity(quantity, value).value}
          tickUnit={tickUnit(quantity)}
          reference={{ value: goal.target, label: 'Cible' }}
          height={180}
        />
      </div>
    </Card>
  );
}

function GoalForm({ onClose }: { onClose: () => void }) {
  const { health, format } = useHealth();
  const toast = useToast();
  const [metric, setMetric] = useState<MetricId>('weight');
  const [errors, setErrors] = useState<{ target?: string; warning?: string }>({});
  const { cadences } = GOAL_CHOICES.find((choice) => choice.metric === metric)!;
  const { quantity, label } = METRICS[metric];
  const current = latestUpTo(health, metric, health.today)?.value ?? null;
  const isTrend = cadences[0] === 'trend';
  // La cible se saisit dans l'unité affichée ; elle est convertie vers l'unité canonique.
  const displayFactor =
    quantity === 'mass' || quantity === 'kilometers'
      ? parseNumber(format.quantity(quantity, 1000).value)! / 1000
      : 1;
  const unit =
    quantity === 'hours'
      ? 'heures'
      : quantity === 'minutes'
        ? 'minutes'
        : quantity === 'count'
          ? 'pas'
          : format.quantity(quantity, 1).unit;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const entered = parseNumber(String(form.get('target')));
    const deadline = isTrend ? String(form.get('deadline') ?? '') || null : null;
    if (entered === null || entered <= 0) {
      setErrors({ target: 'Indiquez une cible positive.' });
      return;
    }
    const target = entered / displayFactor;
    if (
      (metric === 'sleepDuration' && target > 12) ||
      (metric === 'hydration' && target > 5) ||
      (metric === 'bodyFat' && target < 5)
    ) {
      setErrors({ target: 'Cette cible sort des valeurs raisonnables.' });
      return;
    }
    if (metric === 'weight' && current !== null) {
      const warning = weightGoalWarning({
        currentKg: current,
        targetKg: target,
        heightCm: health.profile.heightCm,
        today: health.today,
        deadline,
      });
      if (warning) {
        setErrors({ warning: WARNINGS[warning] });
        return;
      }
    }
    updateEntries((entries) => ({
      goals: [
        ...entries.goals,
        {
          id: createId(),
          metric,
          cadence: isTrend ? 'trend' : (form.get('cadence') as GoalCadence),
          startValue: isTrend ? current : null,
          target,
          startDate: health.today,
          deadline,
        },
      ],
    }));
    toast('Objectif créé');
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <SelectField
        label="Indicateur"
        value={metric}
        options={GOAL_CHOICES.map((choice) => ({
          value: choice.metric,
          label: METRICS[choice.metric].label,
        }))}
        onChange={(event) => {
          setMetric(event.target.value as MetricId);
          setErrors({});
        }}
      />
      {!isTrend && (
        <SelectField
          key={metric}
          label="Rythme"
          name="cadence"
          options={cadences.map((value) => ({ value, label: CADENCE_LABELS[value] }))}
        />
      )}
      <TextField
        label={`Cible (${unit})`}
        name="target"
        inputMode="decimal"
        error={errors.target}
        hint={
          isTrend && current !== null
            ? `${label} actuel : ${format.text(quantity, current)}`
            : undefined
        }
      />
      {isTrend && (
        <TextField label="Échéance (facultative)" name="deadline" type="date" min={health.today} />
      )}
      {errors.warning && <Notice tone="caution">{errors.warning}</Notice>}
      <div className="flex justify-end">
        <Button type="submit">Créer l’objectif</Button>
      </div>
    </form>
  );
}

export function GoalsView() {
  const { health, format } = useHealth();
  const [isAdding, setIsAdding] = useState(false);
  return (
    <>
      <PageHeader title="Objectifs">
        <Button onClick={() => setIsAdding(true)}>
          <Plus className="size-4" aria-hidden />
          Nouvel objectif
        </Button>
      </PageHeader>
      {health.goals.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {health.goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} format={format} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="Aucun objectif"
            action={<Button onClick={() => setIsAdding(true)}>Créer un objectif</Button>}
          >
            Un objectif simple et régulier, comme une durée de sommeil, est un bon début.
          </EmptyState>
        </Card>
      )}
      <Dialog title="Nouvel objectif" isOpen={isAdding} onClose={() => setIsAdding(false)}>
        <GoalForm onClose={() => setIsAdding(false)} />
      </Dialog>
    </>
  );
}
