'use client';

import { addDays, eachDay } from '@health/analytics';
import { Card, CardHeader, SERIES_COLORS, TimeChart, type ChartRow } from '@health/ui';
import { useHealth } from '@/data/provider';
import { formatDay, formatNumber } from '@/lib/format';

const SERIES = [
  { key: 'mood', label: 'Humeur' },
  { key: 'energy', label: 'Énergie' },
  { key: 'stress', label: 'Stress' },
] as const;

/** Notes de 1 à 5 saisies par la personne. Rien ne s'affiche tant qu'aucune n'existe. */
export function FeelingChart() {
  const { health, entries } = useHealth();
  const from = addDays(health.today, -29);
  const rows: ChartRow[] = eachDay(from, health.today).map((date) => {
    const feeling = entries.feelings[date];
    return {
      label: formatDay.medium(date),
      tick: formatDay.short(date),
      values: {
        mood: feeling?.mood ?? null,
        energy: feeling?.energy ?? null,
        stress: feeling?.stress ?? null,
      },
    };
  });
  if (!rows.some(({ values }) => Object.values(values).some((value) => value !== null)))
    return null;
  return (
    <Card>
      <CardHeader title="Mon ressenti sur 30 jours" description="Vos notes, de 1 à 5" />
      <TimeChart
        description="Humeur, énergie et stress notés sur les 30 derniers jours"
        rows={rows}
        series={SERIES.map((item, index) => ({
          ...item,
          color: SERIES_COLORS[index]!,
          type: 'line' as const,
        }))}
        format={(value) => `${formatNumber(value)} sur 5`}
        formatTick={(value) => formatNumber(value, 1)}
        height={200}
      />
    </Card>
  );
}
