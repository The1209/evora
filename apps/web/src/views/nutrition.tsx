'use client';

import { energyBalance, scaleNutrients, sumNutrients } from '@health/analytics';
import type { Food, MealEntry, MealSlot } from '@health/types';
import {
  Button,
  Card,
  CardHeader,
  DataList,
  Dialog,
  IconButton,
  Metric,
  Notice,
  SearchField,
  SERIES_COLORS,
  SegmentBar,
  SelectField,
  TextField,
  useToast,
} from '@health/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DaySwitcher, useDay } from '@/components/day-switcher';
import { MetricCard } from '@/components/metric-chart';
import { PageHeader } from '@/components/page-header';
import { PeriodPicker, usePeriod } from '@/components/period-picker';
import { WaterButtons } from '@/components/water-buttons';
import { isUserEntry } from '@/data/health';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { valueOn } from '@/features/metrics';
import { formatDay, formatNumber } from '@/lib/format';
import { parseNumber, searchable } from '@/lib/parse';

const SLOTS: Record<MealSlot, string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  dinner: 'Dîner',
  snack: 'Collations',
};

const NUTRIENT_FIELDS = [
  ['kcal', 'Énergie (kcal)'],
  ['protein', 'Protéines (g)'],
  ['carbs', 'Glucides (g)'],
  ['fat', 'Lipides (g)'],
] as const;

function AddMeal({
  date,
  initialSlot,
  onClose,
}: {
  date: string;
  initialSlot: MealSlot;
  onClose: () => void;
}) {
  const { health } = useHealth();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [food, setFood] = useState<Food | null>(null);
  const [isManual, setIsManual] = useState(false);
  const [grams, setGrams] = useState('');
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [error, setError] = useState<string>();
  const results = health.foods.filter((item) =>
    searchable(item.name).includes(searchable(query.trim())),
  );

  const save = (entry: Omit<MealEntry, 'id' | 'date' | 'slot' | 'source'>) => {
    updateEntries((current) => ({
      meals: [...current.meals, { ...entry, id: createId(), date, slot, source: 'manual' }],
    }));
    toast(`${entry.name} ajouté`);
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (food) {
      const quantity = parseNumber(grams);
      if (quantity === null || quantity <= 0 || quantity > 5000) {
        setError('Indiquez une quantité entre 1 et 5 000 g.');
        return;
      }
      save({
        foodId: food.id,
        name: food.name,
        grams: quantity,
        nutrients: scaleNutrients(food.per100g, quantity),
      });
      return;
    }
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    const values = NUTRIENT_FIELDS.map(([key]) => parseNumber(String(form.get(key))));
    if (!name || values.some((value) => value === null || value < 0 || value > 10_000)) {
      setError('Indiquez un nom et des valeurs positives.');
      return;
    }
    const [kcal, protein, carbs, fat] = values as [number, number, number, number];
    save({
      foodId: 'custom',
      name,
      grams: 0,
      nutrients: { kcal, protein, carbs, fat, fiber: 0, sugar: 0 },
    });
  };

  const slotField = (
    <SelectField
      label="Repas"
      value={slot}
      options={Object.entries(SLOTS).map(([value, label]) => ({ value, label }))}
      onChange={(event) => setSlot(event.target.value as MealSlot)}
    />
  );

  if (!food && !isManual) {
    return (
      <div className="space-y-4">
        <SearchField
          label="Rechercher un aliment"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ul className="max-h-72 divide-y divide-line overflow-y-auto">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex w-full items-baseline justify-between gap-3 px-2 py-3 text-left text-sm hover:bg-canvas"
                onClick={() => {
                  setFood(item);
                  setGrams(String(item.portionGrams));
                }}
              >
                <span className="font-semibold">{item.name}</span>
                <span className="text-muted">{item.per100g.kcal} kcal / 100 g</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="py-6 text-center text-sm text-muted">
              Aucun aliment trouvé dans la liste de démonstration.
            </li>
          )}
        </ul>
        <Button variant="secondary" className="w-full" onClick={() => setIsManual(true)}>
          Saisir les valeurs à la main
        </Button>
        <p className="text-xs text-muted">
          Liste de démonstration de {health.foods.length} aliments. Open Food Facts, codes-barres et
          photos arriveront plus tard.
        </p>
      </div>
    );
  }

  const quantity = parseNumber(grams);
  const preview =
    food && quantity !== null && quantity >= 0 ? scaleNutrients(food.per100g, quantity) : null;
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {slotField}
      {food ? (
        <>
          <TextField
            label={`Quantité de « ${food.name} » (g)`}
            inputMode="decimal"
            value={grams}
            error={error}
            hint={`Portion courante : ${food.portionGrams} g`}
            onChange={(event) => {
              setGrams(event.target.value);
              setError(undefined);
            }}
          />
          {preview && (
            <p className="text-sm">
              Soit environ{' '}
              <strong className="font-semibold">{formatNumber(preview.kcal)} kcal</strong>,{' '}
              {formatNumber(preview.protein)} g de protéines, {formatNumber(preview.carbs)} g de
              glucides et {formatNumber(preview.fat)} g de lipides.
            </p>
          )}
        </>
      ) : (
        <>
          <TextField label="Nom" name="name" maxLength={80} error={error} />
          <div className="grid grid-cols-2 gap-3">
            {NUTRIENT_FIELDS.map(([key, label]) => (
              <TextField key={key} label={label} name={key} inputMode="decimal" defaultValue="0" />
            ))}
          </div>
        </>
      )}
      <div className="flex justify-end gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            setFood(null);
            setIsManual(false);
            setError(undefined);
          }}
        >
          Retour
        </Button>
        <Button type="submit">Ajouter</Button>
      </div>
    </form>
  );
}

function MealCard({
  slot,
  meals,
  onAdd,
}: {
  slot: MealSlot;
  meals: MealEntry[];
  onAdd: () => void;
}) {
  const toast = useToast();
  const total = sumNutrients(meals.map((meal) => meal.nutrients));
  return (
    <Card>
      <CardHeader
        title={SLOTS[slot]}
        description={
          meals.length
            ? `${formatNumber(total.kcal)} kcal, ${formatNumber(total.protein)} g de protéines`
            : 'Rien de saisi'
        }
        action={
          <IconButton label={`Ajouter : ${SLOTS[slot]}`} variant="secondary" onClick={onAdd}>
            <Plus className="size-4" aria-hidden />
          </IconButton>
        }
      />
      <ul className="divide-y divide-line">
        {meals.map((meal) => (
          <li key={meal.id} className="flex min-h-10 items-center gap-3 py-1.5 text-sm">
            <span className="min-w-0 flex-1">
              {meal.name}
              {meal.grams > 0 && <span className="text-muted"> {meal.grams} g</span>}
            </span>
            <span className="tabular-nums">{formatNumber(meal.nutrients.kcal)} kcal</span>
            {isUserEntry(meal) && (
              <IconButton
                label={`Supprimer : ${meal.name}`}
                className="size-8 text-muted"
                onClick={() => {
                  updateEntries((current) => ({
                    meals: current.meals.filter((item) => item.id !== meal.id),
                  }));
                  toast(`${meal.name} supprimé`);
                }}
              >
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function NutritionView() {
  const { health, format } = useHealth();
  const [date, setDate] = useDay();
  const [adding, setAdding] = useState<MealSlot | null>(null);
  const period = usePeriod('30');
  const meals = health.meals.filter((meal) => meal.date === date);
  const intake = health.intakeByDay.get(date);
  const day = health.days.find((item) => item.date === date)!;
  const spent = valueOn(health, 'energySpent', date);
  const balance = energyBalance(intake?.kcal ?? null, spent);
  const macros =
    intake &&
    ([
      ['Protéines', intake.protein, 4],
      ['Glucides', intake.carbs, 4],
      ['Lipides', intake.fat, 9],
    ] as const);
  return (
    <>
      <PageHeader title="Nutrition" photo="nutrition">
        <DaySwitcher date={date} onChange={setDate} />
        <Button onClick={() => setAdding('snack')}>
          <Plus className="size-4" aria-hidden />
          Ajouter un aliment
        </Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Bilan énergétique estimé"
            description={day.isPartial ? 'Journée en cours' : formatDay.long(date)}
          />
          <DataList
            items={[
              {
                label: 'Apports saisis',
                value: intake ? format.text('energy', intake.kcal) : 'Non saisis',
              },
              {
                label: 'Dépense estimée',
                value: spent === null ? 'Non mesurée' : format.text('energy', spent),
              },
              {
                label: 'Écart',
                value: balance === null ? 'Non calculable' : format.delta('energy', balance),
              },
            ]}
          />
          <p className="mt-4 text-xs text-muted">
            Montres et étiquettes comportent une marge d’erreur importante : lisez la tendance
            plutôt que la valeur du jour.
          </p>
        </Card>
        <Card>
          <CardHeader title="Macronutriments" description="Part de l’énergie" />
          {macros ? (
            <>
              <SegmentBar
                segments={macros.map(([label, grams, kcal], index) => ({
                  key: label,
                  label,
                  value: grams * kcal,
                  display: format.text('grams', grams),
                  color: SERIES_COLORS[index]!,
                }))}
              />
              <div className="mt-4">
                <DataList
                  items={[
                    { label: 'Fibres', value: format.text('grams', intake.fiber) },
                    { label: 'Sucres', value: format.text('grams', intake.sugar) },
                  ]}
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Aucun repas saisi ce jour.</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Boissons" />
          <p className="mb-4">
            <Metric
              value={day.hydrationMl === null ? null : formatNumber(day.hydrationMl / 1000, 2)}
              unit="L d’eau"
            />
          </p>
          <WaterButtons date={date} />
          <div className="mt-5">
            <DataList
              items={[
                {
                  label: 'Alcool',
                  value:
                    day.alcoholUnits === null
                      ? 'Non saisi'
                      : format.text('drinks', day.alcoholUnits),
                  hint: 'Verres standard de 10 g',
                },
              ]}
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(Object.keys(SLOTS) as MealSlot[]).map((slot) => (
          <MealCard
            key={slot}
            slot={slot}
            meals={meals.filter((meal) => meal.slot === slot)}
            onAdd={() => setAdding(slot)}
          />
        ))}
      </div>

      <Notice title="Pas encore disponibles">
        Codes-barres, analyse de photos, recettes, favoris, vitamines et minéraux (version 0.4).
      </Notice>

      <div className="flex flex-wrap items-end justify-between gap-3 pt-4">
        <h2 className="text-xl font-semibold tracking-tight">Tendances</h2>
        <PeriodPicker period={period} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {(['energyIntake', 'protein', 'hydration', 'alcohol'] as const).map((metric) => (
          <MetricCard
            key={metric}
            metric={metric}
            from={period.from}
            to={period.to}
            isSmoothed={metric !== 'alcohol'}
          />
        ))}
      </div>

      <Dialog title="Ajouter un aliment" isOpen={adding !== null} onClose={() => setAdding(null)}>
        {adding && <AddMeal date={date} initialSlot={adding} onClose={() => setAdding(null)} />}
      </Dialog>
    </>
  );
}
