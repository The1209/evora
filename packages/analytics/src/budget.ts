import type {
  Budget,
  BudgetMovement,
  ExpenseCategory,
  MonthKey,
  RecurringMovement,
  SavingsGoal,
} from '@health/types';

export const monthOf = (day: string): MonthKey => day.slice(0, 7);

export function addMonths(month: MonthKey, count: number): MonthKey {
  const [year, number] = month.split('-').map(Number) as [number, number];
  const index = year * 12 + number - 1 + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function diffMonths(from: MonthKey, to: MonthKey): number {
  const index = (month: MonthKey) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5));
  return index(to) - index(from);
}

const total = (items: readonly { amountCents: number }[]) =>
  items.reduce((sum, item) => sum + item.amountCents, 0);

const isActiveIn = ({ from, until }: RecurringMovement, month: MonthKey) =>
  from <= month && (until === null || month <= until);

export interface BudgetMonth {
  month: MonthKey;
  /** `null` : aucun revenu saisi, donc aucun reste calculable. */
  incomeCents: number | null;
  fixedCents: number;
  expenseCents: number;
  depositCents: number;
  withdrawalCents: number;
  /** Somme que les épargnes prévoient ce mois-ci. */
  plannedCents: number;
  /** Épargne prévue pas encore mise de côté. */
  toSaveCents: number;
  /** Ce qui reste à dépenser en gardant de quoi épargner comme prévu. Négatif si c'est dépassé. */
  availableCents: number | null;
  categories: { category: ExpenseCategory; amountCents: number }[];
}

/** Les mouvements mensuels comptent dès le premier jour du mois. */
export function budgetMonth(budget: Budget, month: MonthKey): BudgetMonth {
  const movements = budget.movements.filter(({ date }) => monthOf(date) === month);
  const recurring = budget.recurring.filter((item) => isActiveIn(item, month));
  const of = (kind: BudgetMovement['kind']) => movements.filter((item) => item.kind === kind);
  const incomes = [...of('income'), ...recurring.filter(({ kind }) => kind === 'income')];
  const fixed = recurring.filter(({ kind }) => kind === 'expense');
  const expenses = [...of('expense'), ...fixed];
  const byCategory = new Map<ExpenseCategory, number>();
  for (const { category, amountCents } of expenses) {
    const key = category ?? 'other';
    byCategory.set(key, (byCategory.get(key) ?? 0) + amountCents);
  }
  const incomeCents = incomes.length ? total(incomes) : null;
  const expenseCents = total(expenses);
  const depositCents = total(of('deposit'));
  const withdrawalCents = total(of('withdrawal'));
  const progress = budget.savingsGoals.map((goal) => savingsProgress(budget, goal, month));
  const toSaveCents = progress.reduce((sum, item) => sum + item.toSaveCents, 0);
  return {
    month,
    incomeCents,
    fixedCents: total(fixed),
    expenseCents,
    depositCents,
    withdrawalCents,
    plannedCents: budget.savingsGoals.reduce((sum, goal) => sum + goal.monthlyCents, 0),
    toSaveCents,
    availableCents:
      incomeCents === null
        ? null
        : incomeCents + withdrawalCents - expenseCents - depositCents - toSaveCents,
    categories: [...byCategory]
      .map(([category, amountCents]) => ({ category, amountCents }))
      .sort((a, b) => b.amountCents - a.amountCents),
  };
}

export interface SavingsProgress {
  /** Total de côté à la fin du mois demandé. */
  savedCents: number;
  monthCents: number;
  /** Reste à mettre de côté ce mois-ci, sans dépasser le montant visé. */
  toSaveCents: number;
  /** De 0 à 100 ; `null` sans montant visé. */
  percent: number | null;
  /** Mois où le montant visé serait atteint au rythme prévu. */
  reachedIn: MonthKey | null;
  /** Somme mensuelle nécessaire pour tenir l'échéance ; `null` sans échéance ou si elle est passée. */
  neededMonthlyCents: number | null;
}

export function savingsProgress(
  budget: Budget,
  goal: SavingsGoal,
  month: MonthKey,
): SavingsProgress {
  const own = budget.movements.filter(
    ({ goalId, date }) => goalId === goal.id && monthOf(date) <= month,
  );
  const sum = (kind: BudgetMovement['kind'], items: BudgetMovement[]) =>
    total(items.filter((item) => item.kind === kind));
  const savedCents = goal.startCents + sum('deposit', own) - sum('withdrawal', own);
  const monthCents = sum(
    'deposit',
    own.filter(({ date }) => monthOf(date) === month),
  );
  const leftCents = goal.targetCents === null ? null : Math.max(0, goal.targetCents - savedCents);
  const planned = Math.max(0, goal.monthlyCents - monthCents);
  const toSaveCents = leftCents === null ? planned : Math.min(planned, leftCents);
  const nextMonths = leftCents === null ? 0 : leftCents - toSaveCents;
  // Le mois en cours ne compte que s'il reste quelque chose à y verser.
  const slots = goal.deadline
    ? diffMonths(month, goal.deadline) + (planned > 0 || goal.monthlyCents === 0 ? 1 : 0)
    : 0;
  return {
    savedCents,
    monthCents,
    toSaveCents,
    percent: goal.targetCents
      ? Math.min(100, Math.max(0, (savedCents / goal.targetCents) * 100))
      : null,
    reachedIn:
      leftCents === null || leftCents === 0 || goal.monthlyCents <= 0
        ? null
        : addMonths(month, Math.ceil(nextMonths / goal.monthlyCents)),
    neededMonthlyCents: leftCents && slots > 0 ? Math.ceil(leftCents / slots) : null,
  };
}

const CAPACITY_MONTHS = 3;

/** Moyenne de ce qui restait après les dépenses, sur les mois complets avec revenus et dépenses. */
export function savingCapacity(
  budget: Budget,
  current: MonthKey,
): { averageCents: number; months: number } | null {
  const complete = Array.from({ length: CAPACITY_MONTHS }, (_, index) =>
    budgetMonth(budget, addMonths(current, -index - 1)),
  ).filter(({ incomeCents, expenseCents }) => incomeCents !== null && expenseCents > 0);
  if (complete.length < 2) return null;
  const left = complete.reduce((sum, item) => sum + item.incomeCents! - item.expenseCents, 0);
  return { averageCents: Math.round(left / complete.length), months: complete.length };
}

/** Du premier mois saisi au mois demandé, douze au plus. */
export function budgetHistory(
  budget: Budget,
  to: MonthKey,
): (BudgetMonth & { savedCents: number })[] {
  const first = [
    ...budget.movements.map(({ date }) => monthOf(date)),
    ...budget.recurring.map(({ from }) => from),
  ].reduce((a, b) => (a < b ? a : b), to);
  const length = Math.min(12, diffMonths(first, to) + 1);
  return Array.from({ length }, (_, index) => {
    const month = addMonths(to, index - length + 1);
    return { ...budgetMonth(budget, month), savedCents: totalSaved(budget, month) };
  });
}

/** Tout ce qui est de côté à la fin d'un mois, avec ou sans projet. */
export function totalSaved(budget: Budget, month: MonthKey): number {
  const past = budget.movements.filter(({ date }) => monthOf(date) <= month);
  const of = (kind: BudgetMovement['kind']) => total(past.filter((item) => item.kind === kind));
  const start = budget.savingsGoals.reduce((sum, goal) => sum + goal.startCents, 0);
  return start + of('deposit') - of('withdrawal');
}

/** Arrête un mouvement mensuel à partir d'un mois, sans réécrire les mois passés. */
export function stopRecurring(
  items: readonly RecurringMovement[],
  id: string,
  month: MonthKey,
): RecurringMovement[] {
  return items.flatMap((item) => {
    if (item.id !== id) return [item];
    return item.from >= month ? [] : [{ ...item, until: addMonths(month, -1) }];
  });
}
