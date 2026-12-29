'use client';

import { energyBalance, scaleNutrients, sumNutrients } from '@health/analytics';
import type { MealEntry, MealSlot, Product } from '@health/types';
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
  SegmentBar,
  SelectField,
  TextField,
  useToast,
} from '@health/ui';
import { Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { DaySwitcher, useDay } from '@/components/day-switcher';
import { PageHeader } from '@/components/page-header';
import { usePeriod } from '@/components/period-picker';
import { AlcoholButtons, WaterButtons } from '@/components/quick-add';
import { Trends } from '@/components/trends';
import { searchProducts } from '@/data/products';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { valueOn } from '@/features/metrics';
import { macroSegments } from '@/features/nutrition';
import { formatDay, formatNumber, SOURCE_LABELS } from '@/lib/format';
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
  const [food, setFood] = useState<Product | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const latest = useRef('');
  const [isManual, setIsManual] = useState(false);
  const [grams, setGrams] = useState('');
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [error, setError] = useState<string>();
  const common = health.foods.filter((item) =>
    searchable(item.name).includes(searchable(query.trim())),
  );
  const results: Product[] = [...common, ...(products ?? [])];

  const search = async () => {
    const text = query.trim();
    latest.current = text;
    setIsSearching(true);
    setSearchError(null);
    const answer = await searchProducts(text);
    // Le texte a changé pendant la recherche : cette réponse ne le concerne plus.
    if (latest.current !== text) return;
    setIsSearching(false);
    setProducts(answer.products);
    setSearchError(answer.error);
  };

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
      nutrients: { kcal, protein, carbs, fat, fiber: null, sugar: null },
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
          onChange={(event) => {
            setQuery(event.target.value);
            latest.current = '';
            setProducts(null);
            setIsSearching(false);
            setSearchError(null);
          }}
        />
        <ul className="max-h-72 divide-y divide-line overflow-y-auto">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex w-full items-baseline justify-between gap-3 px-2 py-3 text-left text-sm hover:bg-canvas"
                onClick={() => {
                  setFood(item);
                  setGrams(item.portionGrams === null ? '' : String(item.portionGrams));
                }}
              >
                <span className="font-semibold">{item.name}</span>
                <span className="shrink-0 text-muted">
                  {formatNumber(item.per100g.kcal)} kcal / 100 g
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="py-6 text-center text-sm text-muted">
              {products
                ? 'Aucun produit trouvé avec ses valeurs nutritionnelles.'
                : 'Aucun aliment courant ne correspond.'}
            </li>
          )}
        </ul>
        {searchError && (
          <p role="alert" className="text-sm text-danger-ink">
            {searchError}
          </p>
        )}
        {query.trim().length >= 2 && !products && (
          <Button className="w-full" disabled={isSearching} onClick={() => void search()}>
            {isSearching ? 'Recherche…' : 'Chercher dans Open Food Facts'}
          </Button>
        )}
        <Button variant="secondary" className="w-full" onClick={() => setIsManual(true)}>
          Saisir les valeurs à la main
        </Button>
        <p className="text-xs text-muted">
          Écrivez un nom de produit ou les chiffres d’un code-barres. Les produits viennent d’
          <a
            href="https://fr.openfoodfacts.org"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Open Food Facts
          </a>{' '}
          (licence ODbL), une base remplie par des bénévoles : comparez avec l’étiquette.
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
            hint={
              food.portionGrams === null
                ? 'Portion non indiquée.'
                : `Portion courante : ${formatNumber(food.portionGrams)} g`
            }
            onChange={(event) => {
              setGrams(event.target.value);
              setError(undefined);
            }}
          />
          {preview && (
            <p className="text-sm">
              Soit environ{' '}
              <strong className="font-semibold">{formatNumber(preview.kcal)} kcal</strong>
              {(
                [
                  ['protéines', preview.protein],
                  ['glucides', preview.carbs],
                  ['lipides', preview.fat],
                ] as const
              ).map(
                ([label, value]) =>
                  `, ${label} : ${value === null ? 'non indiqués' : `${formatNumber(value)} g`}`,
              )}
              .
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
      <div className="flex justify-end gap-2 max-sm:*:flex-1">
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
            ? total.protein === null
              ? `${formatNumber(total.kcal)} kcal`
              : `${formatNumber(total.kcal)} kcal, ${formatNumber(total.protein)} g de protéines`
            : 'Rien de saisi'
        }
        action={
          <Button
            aria-label={`Ajouter : ${SLOTS[slot]}`}
            variant="secondary"
            size="sm"
            onClick={onAdd}
          >
            Ajouter
          </Button>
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
            <IconButton
              label={`Supprimer : ${meal.name}`}
              className="size-8 text-muted pointer-coarse:-my-1.5"
              onClick={() => {
                updateEntries((current) => ({
                  meals: current.meals.filter((item) => item.id !== meal.id),
                }));
                toast(`${meal.name} supprimé`);
              }}
            >
              <Trash2 className="size-4" aria-hidden />
            </IconButton>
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
  const imported = health.nutrition.find((item) => item.date === date);
  const macros = intake ? macroSegments(intake, format) : [];
  return (
    <>
      <PageHeader title="Nutrition" photo="nutrition">
        <DaySwitcher date={date} onChange={setDate} />
        <Button onClick={() => setAdding('snack')}>Ajouter un aliment</Button>
      </PageHeader>

      <div className="grid gap-x-10 gap-y-8 @4xl:grid-cols-3">
        <Card>
          <CardHeader
            title="Bilan énergétique estimé"
            description={day.isPartial ? 'Journée en cours' : formatDay.long(date)}
          />
          <DataList
            items={[
              {
                label: imported ? 'Apports importés' : 'Apports saisis',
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
            Montres et étiquettes comportent une marge d’erreur importante : lisez la tendance
            plutôt que la valeur du jour.
          </p>
        </Card>
        <Card>
          <CardHeader title="Macronutriments" description="Part de l’énergie" />
          {intake ? (
            <>
              {macros.length > 0 ? (
                <SegmentBar segments={macros} />
              ) : (
                <p className="text-sm text-muted">Répartition non fournie par l’application.</p>
              )}
              <div className="mt-4">
                <DataList
                  items={(
                    [
                      ['Fibres', intake.fiber],
                      ['Sucres', intake.sugar],
                    ] as const
                  ).map(([label, grams]) => ({
                    label,
                    value: grams === null ? 'Non fournis' : format.text('grams', grams),
                  }))}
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
            <div className="mt-3">
              <AlcoholButtons date={date} />
            </div>
          </div>
        </Card>
      </div>

      {imported && (
        <Notice title={`Apports lus dans ${SOURCE_LABELS[imported.source]}`}>
          Total du jour noté dans {imported.app || 'votre application'}, sans le détail des repas.
          {meals.length > 0 &&
            ' Les repas saisis ci-dessous n’y sont pas ajoutés, pour ne rien compter deux fois.'}
        </Notice>
      )}

      <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
        {(Object.keys(SLOTS) as MealSlot[]).map((slot) => (
          <MealCard
            key={slot}
            slot={slot}
            meals={meals.filter((meal) => meal.slot === slot)}
            onAdd={() => setAdding(slot)}
          />
        ))}
      </div>

      <Trends
        period={period}
        metrics={['energyIntake', 'protein', 'hydration', 'alcohol']}
        unsmoothed={['alcohol']}
      />

      <Dialog title="Ajouter un aliment" isOpen={adding !== null} onClose={() => setAdding(null)}>
        {adding && <AddMeal date={date} initialSlot={adding} onClose={() => setAdding(null)} />}
      </Dialog>
    </>
  );
}
