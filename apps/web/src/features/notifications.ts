import { addDays, budgetMonth, monthOf } from '@health/analytics';
import type { Budget } from '@health/types';
import type { Health } from '@/data/health';
import type { NotificationKind, Settings } from '@/data/settings';
import { formatDay } from '@/lib/format';
import { evaluateGoal, goalTitle } from './goals';
import { METRICS } from './metrics';
import { monthToReview } from './month-review';
import { calendarPeriod, describeFact } from './reports';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  date: string;
  href: string;
}

/** Notifications déduites des données. Aucune valeur médicale n'y figure. */
export function buildNotifications(
  health: Health,
  settings: Settings,
  budget: Budget,
): AppNotification[] {
  return [...savingReminder(budget, health.today), ...healthNotifications(health)]
    .filter((item) => settings.notifications[item.kind])
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Sans montant : une notification peut être lue par-dessus l'épaule. */
function savingReminder(budget: Budget, today: string): AppNotification[] {
  const month = monthOf(today);
  if (budgetMonth(budget, month).toSaveCents <= 0) return [];
  return [
    {
      id: `saving-${month}`,
      kind: 'saving',
      title: 'Épargne du mois à mettre de côté',
      detail: formatDay.month(`${month}-01`),
      date: `${month}-01`,
      href: '/budget',
    },
  ];
}

function healthNotifications(health: Health): AppNotification[] {
  const { today } = health;
  if (!health.connections.length) return [];
  const items: AppNotification[] = [
    {
      id: `report-morning-${today}`,
      kind: 'report',
      title: 'Bilan du matin disponible',
      detail: formatDay.long(today),
      date: today,
      href: '/bilan',
    },
    {
      id: `report-evening-${addDays(today, -1)}`,
      kind: 'report',
      title: 'Bilan du soir disponible',
      detail: formatDay.long(addDays(today, -1)),
      date: addDays(today, -1),
      href: '/bilan?vue=soir',
    },
  ];
  if (monthToReview(today) === -1) {
    const { from } = calendarPeriod('month', today, -1);
    items.push({
      id: `report-month-${from.slice(0, 7)}`,
      kind: 'report',
      title: 'Récapitulatif du mois disponible',
      detail: formatDay.month(from),
      date: `${today.slice(0, 7)}-01`,
      href: '/bilan?vue=mois',
    });
  }
  for (const activity of health.activities.filter((item) => item.date >= addDays(today, -4))) {
    items.push({
      id: `activity-${activity.id}`,
      kind: 'activity',
      title: 'Activité importée',
      detail: activity.title,
      date: activity.date,
      href: `/activite/${activity.id}`,
    });
  }
  for (const goal of health.goals) {
    if (evaluateGoal(health, goal).isReached) {
      items.push({
        id: `goal-${goal.id}-${today.slice(0, 7)}`,
        kind: 'goal',
        title: 'Objectif atteint',
        detail: goalTitle(goal),
        date: today,
        href: '/objectifs',
      });
    }
  }
  for (const metric of ['hrv', 'restingHeartRate', 'sleepDuration'] as const) {
    if (describeFact(health, metric, today).status === 'worse') {
      items.push({
        id: `trend-${metric}-${today}`,
        kind: 'trend',
        title: 'Mesure inhabituelle',
        detail: METRICS[metric].label,
        date: today,
        href: '/recuperation',
      });
    }
  }
  return items;
}
