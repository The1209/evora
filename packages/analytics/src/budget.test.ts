import type { Budget, BudgetMovement, SavingsGoal } from '@health/types';
import { describe, expect, it } from 'vitest';
import {
  addMonths,
  budgetHistory,
  budgetMonth,
  diffMonths,
  savingsProgress,
  savingCapacity,
  stopRecurring,
  totalSaved,
} from './index';

let count = 0;
const move = (
  date: string,
  kind: BudgetMovement['kind'],
  euros: number,
  values: Partial<BudgetMovement> = {},
): BudgetMovement => ({
  id: `m${(count += 1)}`,
  date,
  kind,
  label: 'Test',
  amountCents: euros * 100,
  category: kind === 'expense' ? 'groceries' : null,
  goalId: null,
  ...values,
});
const trip: SavingsGoal = {
  id: 'trip',
  name: 'Voyage',
  monthlyCents: 200_00,
  targetCents: 1000_00,
  startCents: 100_00,
  deadline: null,
};
const budget = (values: Partial<Budget> = {}): Budget => ({
  movements: [],
  recurring: [
    {
      id: 'pay',
      kind: 'income',
      label: 'Salaire',
      amountCents: 2000_00,
      category: null,
      from: '2026-10',
      until: null,
    },
    {
      id: 'rent',
      kind: 'expense',
      label: 'Loyer',
      amountCents: 800_00,
      category: 'housing',
      from: '2026-10',
      until: null,
    },
  ],
  savingsGoals: [trip],
  ...values,
});

describe('budget', () => {
  it('compte les mois à cheval sur deux années', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-03', -15)).toBe('2024-12');
    expect(diffMonths('2026-11', '2027-02')).toBe(3);
  });

  it('réserve l’épargne prévue dans ce qui reste à dépenser', () => {
    const items = budget({
      movements: [
        move('2026-12-03', 'expense', 150),
        move('2026-11-03', 'expense', 999),
        move('2026-12-05', 'deposit', 50, { goalId: 'trip' }),
      ],
    });
    expect(budgetMonth(items, '2026-12')).toMatchObject({
      incomeCents: 2000_00,
      fixedCents: 800_00,
      expenseCents: 950_00,
      depositCents: 50_00,
      toSaveCents: 150_00,
      // 2000 − 950 − 50 déjà versés − 150 encore à verser.
      availableCents: 850_00,
      categories: [
        { category: 'housing', amountCents: 800_00 },
        { category: 'groceries', amountCents: 150_00 },
      ],
    });
  });

  it('ne calcule aucun reste sans revenu saisi, et rend un retrait dépensable', () => {
    expect(budgetMonth(budget({ recurring: [] }), '2026-12')).toMatchObject({
      incomeCents: null,
      availableCents: null,
    });
    const items = budget({ savingsGoals: [], movements: [move('2026-12-02', 'withdrawal', 100)] });
    expect(budgetMonth(items, '2026-12').availableCents).toBe(1300_00);
  });

  it('un versement au-delà du prévu sur une épargne ne dispense pas des autres', () => {
    const second = { ...trip, id: 'car', monthlyCents: 100_00 };
    const items = budget({
      savingsGoals: [trip, second],
      movements: [move('2026-12-02', 'deposit', 300, { goalId: 'trip' })],
    });
    expect(budgetMonth(items, '2026-12')).toMatchObject({
      plannedCents: 300_00,
      toSaveCents: 100_00,
    });
  });

  it('projette une épargne au rythme prévu, sans dépasser le montant visé', () => {
    expect(savingsProgress(budget(), trip, '2026-12')).toEqual({
      savedCents: 100_00,
      monthCents: 0,
      toSaveCents: 200_00,
      percent: 10,
      // 900 restants : 200 en décembre, puis quatre mois.
      reachedIn: '2027-04',
      neededMonthlyCents: null,
    });
    const almost = { ...trip, startCents: 950_00 };
    expect(savingsProgress(budget(), almost, '2026-12')).toMatchObject({
      toSaveCents: 50_00,
      reachedIn: '2026-12',
    });
    const done = { ...trip, startCents: 1200_00 };
    expect(savingsProgress(budget(), done, '2026-12')).toMatchObject({
      toSaveCents: 0,
      percent: 100,
      reachedIn: null,
    });
    const open = { ...trip, targetCents: null };
    expect(savingsProgress(budget(), open, '2026-12')).toMatchObject({
      percent: null,
      reachedIn: null,
    });
  });

  it('donne la somme mensuelle à prévoir pour tenir une échéance', () => {
    const goal = { ...trip, deadline: '2027-02' };
    expect(savingsProgress(budget(), goal, '2026-12').neededMonthlyCents).toBe(300_00);
    // Une fois le versement de décembre fait, il reste janvier et février.
    const paid = budget({ movements: [move('2026-12-02', 'deposit', 200, { goalId: 'trip' })] });
    expect(savingsProgress(paid, goal, '2026-12').neededMonthlyCents).toBe(350_00);
    expect(
      savingsProgress(budget(), { ...goal, deadline: '2026-11' }, '2026-12').neededMonthlyCents,
    ).toBeNull();
  });

  it('estime la capacité d’épargne sur des mois complets seulement', () => {
    expect(savingCapacity(budget(), '2026-11')).toBeNull();
    const items = budget({ movements: [move('2026-11-10', 'expense', 100)] });
    expect(savingCapacity(items, '2026-12')).toEqual({ averageCents: 1150_00, months: 2 });
  });

  it('retrace les mois saisis et le total de côté', () => {
    const items = budget({
      movements: [
        move('2026-11-02', 'deposit', 200, { goalId: 'trip' }),
        move('2026-12-02', 'withdrawal', 50),
      ],
    });
    expect(
      budgetHistory(items, '2026-12').map(({ month, savedCents }) => [month, savedCents]),
    ).toEqual([
      ['2026-10', 100_00],
      ['2026-11', 300_00],
      ['2026-12', 250_00],
    ]);
    expect(totalSaved(items, '2026-12')).toBe(250_00);
  });

  it('arrête un mouvement mensuel sans changer les mois passés', () => {
    const { recurring } = budget();
    expect(stopRecurring(recurring, 'rent', '2026-12')[1]).toMatchObject({ until: '2026-11' });
    expect(stopRecurring(recurring, 'rent', '2026-10')).toHaveLength(1);
  });
});
