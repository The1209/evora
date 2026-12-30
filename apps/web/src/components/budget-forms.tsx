'use client';

import { addDays, addMonths, monthOf, stopRecurring } from '@health/analytics';
import type { BudgetMovement, ExpenseCategory, MonthKey, RecurringMovement } from '@health/types';
import { Button, SelectField, Switch, TextField, useToast } from '@health/ui';
import { useState, type FormEvent } from 'react';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { formatMoney } from '@/lib/format';
import { parseMoney } from '@/lib/parse';

export type MovementKind = BudgetMovement['kind'];

export const CATEGORIES: Record<ExpenseCategory, string> = {
  housing: 'Logement',
  groceries: 'Courses',
  transport: 'Transport',
  subscriptions: 'Abonnements',
  health: 'Santé',
  restaurants: 'Restaurants',
  leisure: 'Loisirs',
  other: 'Autre',
};

export const KINDS: Record<MovementKind, string> = {
  expense: 'Dépense',
  income: 'Revenu',
  deposit: 'Mis de côté',
  withdrawal: 'Repris sur l’épargne',
};

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const euros = (cents: number) => formatMoney(cents).replace(/\s?€/, '');
const AMOUNT_ERROR = 'Indiquez un montant positif, par exemple 45,90.';

const isIncomeOrExpense = (kind: MovementKind): kind is 'income' | 'expense' =>
  kind === 'income' || kind === 'expense';

export function MovementForm({
  month,
  initialKind,
  startsMonthly = false,
  editing,
  onClose,
}: {
  month: MonthKey;
  initialKind: MovementKind;
  startsMonthly?: boolean;
  /** Mouvement mensuel à modifier : le changement vaut à partir du mois affiché. */
  editing?: RecurringMovement;
  onClose: () => void;
}) {
  const { health, entries } = useHealth();
  const toast = useToast();
  const [kind, setKind] = useState(initialKind);
  const [isMonthly, setIsMonthly] = useState(startsMonthly || !!editing);
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({});
  const canRepeat = isIncomeOrExpense(kind);
  const lastDay = addDays(`${addMonths(month, 1)}-01`, -1);
  const maxDate = lastDay < health.today ? lastDay : health.today;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amountCents = parseMoney(String(form.get('amount')));
    if (!amountCents) {
      setErrors({ amount: AMOUNT_ERROR });
      return;
    }
    const category = kind === 'expense' ? (String(form.get('category')) as ExpenseCategory) : null;
    const label =
      String(form.get('label')).trim() || (category ? CATEGORIES[category] : KINDS[kind]);
    if (isIncomeOrExpense(kind) && isMonthly) {
      const added: RecurringMovement = {
        id: createId(),
        kind,
        label,
        amountCents,
        category,
        from: month,
        until: editing?.until ?? null,
      };
      updateEntries((current) => ({
        budgetRecurring: [
          ...(editing
            ? stopRecurring(current.budgetRecurring, editing.id, month)
            : current.budgetRecurring),
          added,
        ],
      }));
    } else {
      const date = String(form.get('date'));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > health.today) {
        setErrors({ date: 'Choisissez une date passée ou celle d’aujourd’hui.' });
        return;
      }
      const goalId = canRepeat ? null : String(form.get('goal') ?? '') || null;
      updateEntries((current) => ({
        budgetMovements: [
          ...current.budgetMovements,
          { id: createId(), date, kind, label, amountCents, category, goalId },
        ],
      }));
    }
    toast(`${label} : ${formatMoney(amountCents)} enregistré`);
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {!editing && (
        <SelectField
          label="Type"
          value={kind}
          options={options(KINDS)}
          onChange={(event) => setKind(event.target.value as MovementKind)}
        />
      )}
      <TextField
        label="Montant (€)"
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={editing && euros(editing.amountCents)}
        error={errors.amount}
      />
      {kind === 'expense' && (
        <SelectField
          label="Catégorie"
          name="category"
          defaultValue={editing?.category ?? 'groceries'}
          options={options(CATEGORIES)}
        />
      )}
      {!canRepeat && entries.savingsGoals.length > 0 && (
        <SelectField
          label="Épargne"
          name="goal"
          options={[
            ...entries.savingsGoals.map(({ id, name }) => ({ value: id, label: name })),
            { value: '', label: 'Sans projet' },
          ]}
        />
      )}
      <TextField
        label="Nom (facultatif)"
        name="label"
        maxLength={60}
        defaultValue={editing?.label}
      />
      {canRepeat && !editing && (
        <Switch
          label="Chaque mois"
          description="Compté automatiquement à partir du mois affiché."
          checked={isMonthly}
          onChange={setIsMonthly}
        />
      )}
      {!(canRepeat && isMonthly) && (
        <TextField
          label="Date"
          name="date"
          type="date"
          max={health.today}
          defaultValue={monthOf(maxDate) === month ? maxDate : health.today}
          error={errors.date}
        />
      )}
      <div className="flex justify-end max-sm:*:flex-1">
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  );
}

export function SavingsGoalForm({ goalId, onClose }: { goalId?: string; onClose: () => void }) {
  const { health, entries } = useHealth();
  const toast = useToast();
  const goal = entries.savingsGoals.find(({ id }) => id === goalId);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? '').trim();
    const name = read('name');
    const monthlyCents = parseMoney(read('monthly'));
    const targetCents = read('target') ? parseMoney(read('target')) : null;
    const startCents = read('start') ? parseMoney(read('start')) : 0;
    const deadline = read('deadline') || null;
    const found: Record<string, string> = {};
    if (!name) found.name = 'Donnez un nom à cette épargne.';
    if (!monthlyCents) found.monthly = AMOUNT_ERROR;
    if (read('target') && !targetCents) found.target = AMOUNT_ERROR;
    if (startCents === null) found.start = AMOUNT_ERROR;
    if (deadline && !/^\d{4}-(0[1-9]|1[0-2])$/.test(deadline)) {
      found.deadline = 'Écrivez l’échéance sous la forme 2027-08.';
    } else if (deadline && !targetCents) {
      found.target = 'Une échéance demande un montant visé.';
    }
    setErrors(found);
    if (Object.keys(found).length || !monthlyCents || startCents === null) return;
    const saved = {
      id: goal?.id ?? createId(),
      name,
      monthlyCents,
      targetCents,
      startCents,
      deadline,
    };
    updateEntries((current) => ({
      savingsGoals: goal
        ? current.savingsGoals.map((item) => (item.id === goal.id ? saved : item))
        : [...current.savingsGoals, saved],
    }));
    toast(goal ? 'Épargne modifiée' : 'Épargne créée');
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField
        label="Nom"
        name="name"
        maxLength={60}
        placeholder="Voyage, imprévus…"
        defaultValue={goal?.name}
        error={errors.name}
      />
      <TextField
        label="À mettre de côté chaque mois (€)"
        name="monthly"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={goal && euros(goal.monthlyCents)}
        error={errors.monthly}
      />
      <TextField
        label="Montant visé (€, facultatif)"
        name="target"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={goal?.targetCents ? euros(goal.targetCents) : undefined}
        error={errors.target}
      />
      <TextField
        label="Déjà de côté (€, facultatif)"
        name="start"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={goal?.startCents ? euros(goal.startCents) : undefined}
        error={errors.start}
      />
      <TextField
        label="Échéance (facultative)"
        name="deadline"
        type="month"
        placeholder="AAAA-MM"
        min={monthOf(health.today)}
        defaultValue={goal?.deadline ?? undefined}
        error={errors.deadline}
      />
      <div className="flex justify-end max-sm:*:flex-1">
        <Button type="submit">{goal ? 'Enregistrer' : 'Créer l’épargne'}</Button>
      </div>
    </form>
  );
}
