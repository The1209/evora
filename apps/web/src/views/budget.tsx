'use client';

import {
  addMonths,
  budgetHistory,
  budgetMonth,
  monthOf,
  savingCapacity,
  savingsProgress,
  stopRecurring,
  totalSaved,
} from '@health/analytics';
import type { RecurringMovement, SavingsGoal } from '@health/types';
import {
  Button,
  Card,
  CardHeader,
  DataList,
  Dialog,
  EmptyState,
  IconButton,
  Notice,
  ProgressBar,
  SERIES_COLORS,
  TimeChart,
  useToast,
} from '@health/ui';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  CATEGORIES,
  KINDS,
  MovementForm,
  SavingsGoalForm,
  type MovementKind,
} from '@/components/budget-forms';
import { PageHeader } from '@/components/page-header';
import { budgetOf } from '@/data/health';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { formatDay, formatMoney } from '@/lib/format';

type Opened =
  | { form: 'movement'; kind: MovementKind; startsMonthly?: boolean; editing?: RecurringMovement }
  | { form: 'goal'; goalId?: string }
  | null;

const monthName = (month: string) => formatDay.month(`${month}-01`);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function GoalItem({
  goal,
  month,
  isCurrent,
  onEdit,
}: {
  goal: SavingsGoal;
  month: string;
  isCurrent: boolean;
  onEdit: () => void;
}) {
  const { health, entries } = useHealth();
  const toast = useToast();
  const progress = savingsProgress(budgetOf(entries), goal, month);
  const { toSaveCents, monthCents, neededMonthlyCents, reachedIn } = progress;
  return (
    <li className="py-4 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{goal.name}</h3>
          <p className="mt-1">
            <span className="text-2xl font-semibold">{formatMoney(progress.savedCents)}</span>
            {goal.targetCents !== null && (
              <span className="text-sm text-muted"> sur {formatMoney(goal.targetCents)}</span>
            )}
          </p>
        </div>
        <div className="flex shrink-0">
          <IconButton label={`Modifier : ${goal.name}`} onClick={onEdit}>
            <Pencil className="size-4" aria-hidden />
          </IconButton>
          <IconButton
            label={`Supprimer : ${goal.name}`}
            onClick={() => {
              updateEntries((current) => ({
                savingsGoals: current.savingsGoals.filter(({ id }) => id !== goal.id),
              }));
              toast('Épargne supprimée. Ses versements restent dans vos mouvements.');
            }}
          >
            <Trash2 className="size-4" aria-hidden />
          </IconButton>
        </div>
      </div>
      {progress.percent !== null && (
        <div className="mt-2">
          <ProgressBar value={progress.percent} label={`Progression : ${goal.name}`} />
        </div>
      )}
      <p className="mt-3 text-sm">
        {formatMoney(monthCents)} mis de côté ce mois-ci sur {formatMoney(goal.monthlyCents)}{' '}
        prévus.
        {progress.percent === 100 && ' Montant visé atteint.'}
        {isCurrent && reachedIn && ` À ce rythme, montant atteint en ${monthName(reachedIn)}.`}
      </p>
      {isCurrent && neededMonthlyCents !== null && neededMonthlyCents > goal.monthlyCents && (
        <p className="mt-1 text-sm text-caution-ink">
          Pour tenir l’échéance de {monthName(goal.deadline!)}, il faudrait{' '}
          {formatMoney(neededMonthlyCents)} par mois.
        </p>
      )}
      {isCurrent && toSaveCents > 0 && (
        <Button
          size="sm"
          className="mt-3"
          aria-label={`Noter ${formatMoney(toSaveCents)} mis de côté : ${goal.name}`}
          onClick={() => {
            updateEntries((current) => ({
              budgetMovements: [
                ...current.budgetMovements,
                {
                  id: createId(),
                  date: health.today,
                  kind: 'deposit',
                  label: goal.name,
                  amountCents: toSaveCents,
                  category: null,
                  goalId: goal.id,
                },
              ],
            }));
            toast(`${formatMoney(toSaveCents)} notés pour ${goal.name}`);
          }}
        >
          Noter {formatMoney(toSaveCents)} mis de côté
        </Button>
      )}
    </li>
  );
}

function History({ month }: { month: string }) {
  const { entries } = useHealth();
  const history = budgetHistory(budgetOf(entries), month);
  const rows = (values: (item: (typeof history)[number]) => Record<string, number | null>) =>
    history.map((item) => ({
      label: monthName(item.month),
      tick: formatDay.monthShort(`${item.month}-01`),
      values: values(item),
    }));
  const chart = {
    format: (value: number) => formatMoney(Math.round(value * 100)),
    height: 220,
  };
  return (
    <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
      <Card>
        <CardHeader title="Revenus et dépenses" description="Par mois" />
        <TimeChart
          description="Revenus et dépenses par mois"
          rows={rows(({ incomeCents, expenseCents }) => ({
            income: incomeCents === null ? null : incomeCents / 100,
            expense: expenseCents / 100,
          }))}
          series={[
            { key: 'income', label: 'Revenus', color: SERIES_COLORS[0], type: 'bar' },
            { key: 'expense', label: 'Dépenses', color: SERIES_COLORS[1], type: 'bar' },
          ]}
          {...chart}
        />
      </Card>
      <Card>
        <CardHeader title="Argent de côté" description="Total à la fin de chaque mois" />
        <TimeChart
          description="Total de l’argent de côté à la fin de chaque mois"
          rows={rows(({ savedCents }) => ({ saved: savedCents / 100 }))}
          series={[{ key: 'saved', label: 'De côté', color: SERIES_COLORS[0], type: 'area' }]}
          {...chart}
        />
      </Card>
    </div>
  );
}

export function BudgetView() {
  const { health, entries } = useHealth();
  const toast = useToast();
  const current = monthOf(health.today);
  const [month, setMonth] = useState(current);
  const [opened, setOpened] = useState<Opened>(null);
  const budget = budgetOf(entries);
  const summary = budgetMonth(budget, month);
  const capacity = savingCapacity(budget, current);
  const isCurrent = month === current;
  const isEmpty =
    !budget.movements.length && !budget.recurring.length && !budget.savingsGoals.length;
  const recurring = budget.recurring.filter(
    ({ from, until }) => from <= month && (until === null || until >= month),
  );
  const movements = budget.movements
    .filter(({ date }) => monthOf(date) === month)
    .sort((a, b) => b.date.localeCompare(a.date));
  const { availableCents, toSaveCents } = summary;
  const close = () => setOpened(null);

  return (
    <>
      <PageHeader title="Mon budget">
        {!isEmpty && (
          <Button onClick={() => setOpened({ form: 'movement', kind: 'expense' })}>
            Ajouter un mouvement
          </Button>
        )}
      </PageHeader>

      {isEmpty ? (
        <Card>
          <CardHeader title="Pour commencer" />
          <EmptyState
            title="Notez votre revenu, vos dépenses fixes, puis la somme à mettre de côté chaque mois."
            action={
              <div className="flex flex-wrap gap-3 max-sm:*:w-full">
                <Button
                  onClick={() =>
                    setOpened({ form: 'movement', kind: 'income', startsMonthly: true })
                  }
                >
                  Ajouter mon revenu
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    setOpened({ form: 'movement', kind: 'expense', startsMonthly: true })
                  }
                >
                  Ajouter une dépense fixe
                </Button>
                <Button variant="secondary" onClick={() => setOpened({ form: 'goal' })}>
                  Créer une épargne
                </Button>
              </div>
            }
          >
            Tout se saisit à la main : EVORA n’est pas relié à votre banque.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 sm:justify-start">
            <IconButton label="Mois précédent" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft className="size-5" aria-hidden />
            </IconButton>
            <p className="font-semibold sm:min-w-40 sm:text-center" aria-live="polite">
              {capitalize(monthName(month))}
            </p>
            <IconButton
              label="Mois suivant"
              disabled={isCurrent}
              onClick={() => setMonth(addMonths(month, 1))}
            >
              <ChevronRight className="size-5" aria-hidden />
            </IconButton>
          </div>

          <div className="grid gap-x-10 gap-y-8 @2xl:grid-cols-2">
            <Card>
              <CardHeader title={isCurrent ? 'Reste à dépenser' : 'Reste du mois'} />
              {availableCents === null ? (
                <EmptyState
                  title="Aucun revenu saisi ce mois-ci."
                  action={
                    <Button
                      variant="secondary"
                      onClick={() =>
                        setOpened({ form: 'movement', kind: 'income', startsMonthly: true })
                      }
                    >
                      Ajouter mon revenu
                    </Button>
                  }
                />
              ) : (
                <>
                  <p className="text-4xl font-semibold">{formatMoney(availableCents)}</p>
                  <p className="mt-1 text-sm text-muted">
                    {availableCents < 0
                      ? toSaveCents > 0
                        ? 'Les dépenses et l’épargne prévue dépassent vos revenus du mois.'
                        : 'Les dépenses et l’épargne dépassent vos revenus du mois.'
                      : toSaveCents > 0
                        ? `Après avoir réservé les ${formatMoney(toSaveCents)} encore à mettre de côté.`
                        : 'Après vos dépenses et votre épargne.'}
                  </p>
                </>
              )}
              <div className="mt-5">
                <DataList
                  items={[
                    {
                      label: 'Revenus',
                      value:
                        summary.incomeCents === null
                          ? 'Non saisis'
                          : formatMoney(summary.incomeCents),
                    },
                    {
                      label: 'Dépenses',
                      hint: summary.fixedCents
                        ? `Dont ${formatMoney(summary.fixedCents)} de dépenses fixes`
                        : undefined,
                      value: formatMoney(summary.expenseCents),
                    },
                    { label: 'Mis de côté', value: formatMoney(summary.depositCents) },
                    ...(summary.withdrawalCents
                      ? [
                          {
                            label: 'Repris sur l’épargne',
                            value: formatMoney(summary.withdrawalCents),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Mon épargne"
                description={`${formatMoney(totalSaved(budget, month))} de côté en tout`}
                action={
                  <Button variant="secondary" size="sm" onClick={() => setOpened({ form: 'goal' })}>
                    Nouvelle épargne
                  </Button>
                }
              />
              {budget.savingsGoals.length ? (
                <ul className="divide-y divide-line">
                  {budget.savingsGoals.map((goal) => (
                    <GoalItem
                      key={goal.id}
                      goal={goal}
                      month={month}
                      isCurrent={isCurrent}
                      onEdit={() => setOpened({ form: 'goal', goalId: goal.id })}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  Choisissez une somme à mettre de côté chaque mois : EVORA vous la rappellera.
                </p>
              )}
              {isCurrent && capacity && (
                <Notice className="mt-4">
                  Sur {capacity.months} mois complets récents, il restait en moyenne{' '}
                  {formatMoney(capacity.averageCents)} après vos dépenses.
                  {summary.plannedCents > capacity.averageCents &&
                    ` Vous prévoyez d’en mettre ${formatMoney(summary.plannedCents)} de côté : c’est plus que cette moyenne.`}
                </Notice>
              )}
            </Card>

            <Card>
              <CardHeader title="Dépenses par catégorie" />
              {summary.categories.length ? (
                <ul className="space-y-4">
                  {summary.categories.map(({ category, amountCents }) => (
                    <li key={category}>
                      <div className="mb-1.5 flex justify-between gap-3 text-sm">
                        <span>{CATEGORIES[category]}</span>
                        <span className="font-semibold tabular-nums">
                          {formatMoney(amountCents)}
                        </span>
                      </div>
                      <ProgressBar
                        value={(amountCents / summary.expenseCents) * 100}
                        label={`Part des dépenses : ${CATEGORIES[category]}`}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Aucune dépense saisie ce mois-ci.</p>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Chaque mois"
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label="Ajouter un mouvement mensuel"
                    onClick={() =>
                      setOpened({ form: 'movement', kind: 'expense', startsMonthly: true })
                    }
                  >
                    Ajouter
                  </Button>
                }
              />
              {recurring.length ? (
                <ul className="divide-y divide-line">
                  {recurring.map((item) => (
                    <li key={item.id} className="flex min-h-11 items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1 break-words">
                        {item.label}
                        <span className="text-muted">
                          {' '}
                          {item.kind === 'income' ? 'Revenu' : CATEGORIES[item.category ?? 'other']}
                        </span>
                      </span>
                      <span className="tabular-nums">
                        {item.kind === 'income' ? '+' : '−'}
                        {formatMoney(item.amountCents)}
                      </span>
                      <IconButton
                        label={`Modifier : ${item.label}`}
                        onClick={() =>
                          setOpened({ form: 'movement', kind: item.kind, editing: item })
                        }
                      >
                        <Pencil className="size-4" aria-hidden />
                      </IconButton>
                      <IconButton
                        label={`Arrêter : ${item.label}`}
                        onClick={() => {
                          updateEntries((state) => ({
                            budgetRecurring: stopRecurring(state.budgetRecurring, item.id, month),
                          }));
                          toast(`${item.label} arrêté à partir de ${monthName(month)}`);
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  Salaire, loyer, abonnements : une seule saisie.
                </p>
              )}
            </Card>
          </div>

          <History month={month} />

          <Card>
            <CardHeader title="Mouvements du mois" />
            {movements.length ? (
              <ul className="divide-y divide-line">
                {movements.map((item) => (
                  <li key={item.id} className="flex min-h-11 items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 break-words">
                      {item.label}
                      <span className="block text-muted">
                        {formatDay.short(item.date)},{' '}
                        {(item.category
                          ? CATEGORIES[item.category]
                          : KINDS[item.kind]
                        ).toLowerCase()}
                      </span>
                    </span>
                    <span className="tabular-nums">
                      {item.kind === 'expense' || item.kind === 'deposit' ? '−' : '+'}
                      {formatMoney(item.amountCents)}
                    </span>
                    <IconButton
                      label={`Supprimer : ${item.label}, ${formatDay.short(item.date)}`}
                      onClick={() => {
                        updateEntries((state) => ({
                          budgetMovements: state.budgetMovements.filter(({ id }) => id !== item.id),
                        }));
                        toast(`${item.label} supprimé`);
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </IconButton>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Aucun mouvement saisi ce mois-ci.</p>
            )}
          </Card>
        </>
      )}

      <Dialog
        title={
          opened?.form === 'goal'
            ? opened.goalId
              ? 'Modifier l’épargne'
              : 'Nouvelle épargne'
            : opened?.editing
              ? `Modifier à partir de ${monthName(month)}`
              : 'Ajouter un mouvement'
        }
        isOpen={opened !== null}
        onClose={close}
      >
        {opened?.form === 'goal' && <SavingsGoalForm goalId={opened.goalId} onClose={close} />}
        {opened?.form === 'movement' && (
          <MovementForm
            month={month}
            initialKind={opened.kind}
            startsMonthly={opened.startsMonthly}
            editing={opened.editing}
            onClose={close}
          />
        )}
      </Dialog>
    </>
  );
}
