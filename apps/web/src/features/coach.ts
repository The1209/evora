import { addDays, estimateRecovery, loadRatio, median, sleepMinutes } from '@health/analytics';
import type { CoachSituation, SportProfile } from '@health/evolution';
import type { Health, UserEntries } from '@/data/health';
import type { Settings } from '@/data/settings';

export interface CoachInput {
  situation: CoachSituation;
  /** Séances écartées : les conditions de Strava interdisent de les transmettre à un modèle. */
  excludedStrava: number;
}

/**
 * Résumé transmis au coach. Les catégories refusées dans les paramètres en sont absentes, et les séances
 * venues de Strava aussi, y compris par la charge qu'elles produisent.
 */
export function buildSituation(
  health: Health,
  { feelings }: Pick<UserEntries, 'feelings'>,
  { analysis }: Pick<Settings, 'analysis'>,
  profile: SportProfile,
): CoachInput {
  const { today } = health;
  const from = addDays(today, -27);
  const recent = health.activities.filter((item) => item.date >= from && item.date <= today);
  const usable = recent.filter((item) => item.source !== 'strava');
  const stravaDays = new Set(
    health.activities.filter((item) => item.source === 'strava').map(({ date }) => date),
  );
  const days = health.days.map((day) => ({
    ...day,
    trainingLoad: analysis.activity && !stravaDays.has(day.date) ? day.trainingLoad : null,
  }));
  const recovery = analysis.sleep ? estimateRecovery(days, health.nights, today) : null;
  const factor = (key: 'hrv' | 'restingHeartRate') =>
    recovery?.factors.find((item) => item.key === key);
  const nights = analysis.sleep ? health.nights.filter((night) => night.date >= from) : [];
  const lastNight = nights.find(({ date }) => date === today);
  const feeling = analysis.sleep ? feelings[today] : undefined;
  return {
    excludedStrava: analysis.activity ? recent.length - usable.length : 0,
    situation: {
      today,
      profile,
      recovery: recovery?.score ?? null,
      loadRatio: loadRatio(days, today),
      sleepMinutes: lastNight ? sleepMinutes(lastNight) : null,
      usualSleepMinutes: median(nights.filter(({ date }) => date < today).map(sleepMinutes)),
      hrvMs: factor('hrv')?.value ?? null,
      usualHrvMs: factor('hrv')?.baseline ?? null,
      restingHeartRate: factor('restingHeartRate')?.value ?? null,
      usualRestingHeartRate: factor('restingHeartRate')?.baseline ?? null,
      fatigue: feeling?.fatigue ?? null,
      soreness: feeling?.soreness ?? null,
      energy: feeling?.energy ?? null,
      stress: feeling?.stress ?? null,
      sessions: analysis.activity
        ? usable
            .map(({ date, sport, durationSeconds, trainingLoad }) => ({
              date,
              sport,
              minutes: durationSeconds / 60,
              load: trainingLoad,
            }))
            .sort((a, b) => a.date.localeCompare(b.date))
        : [],
    },
  };
}
