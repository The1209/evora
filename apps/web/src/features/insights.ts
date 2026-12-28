import { correlate, type CorrelationResult } from '@health/analytics';
import type { MetricId } from '@health/types';
import type { Health } from '@/data/health';
import type { Settings } from '@/data/settings';
import { comparableSeries, METRICS } from './metrics';

interface Question {
  x: MetricId;
  y: MetricId;
  /** 1 : effet recherché le lendemain. */
  lagDays: 0 | 1;
  /** Facteurs pouvant expliquer la relation autrement. */
  confounders: string;
}

const QUESTIONS: Question[] = [
  {
    x: 'alcohol',
    y: 'hrv',
    lagDays: 1,
    confounders: 'sorties tardives, repas plus riches, manque de sommeil',
  },
  {
    x: 'alcohol',
    y: 'nightHeartRate',
    lagDays: 1,
    confounders: 'sorties tardives, chaleur, repas tardifs',
  },
  { x: 'trainingLoad', y: 'hrv', lagDays: 1, confounders: 'sommeil, chaleur, hydratation' },
  {
    x: 'trainingLoad',
    y: 'sleepDuration',
    lagDays: 1,
    confounders: 'jour de la semaine, horaires libres le week-end',
  },
  {
    x: 'sleepDuration',
    y: 'hrv',
    lagDays: 0,
    confounders: 'alcool, charge sportive, jour de la semaine',
  },
  { x: 'stress', y: 'hrv', lagDays: 1, confounders: 'charge de travail, sommeil' },
  { x: 'hydration', y: 'restingHeartRate', lagDays: 1, confounders: 'saison, volume de sport' },
  {
    x: 'energyIntake',
    y: 'recovery',
    lagDays: 1,
    confounders: 'charge sportive, erreurs de saisie des repas',
  },
];

export interface Insight extends Question {
  result: CorrelationResult;
}

const cache = new WeakMap<Health, Insight[]>();

/** Relations testées sur les 365 derniers jours, limitées aux catégories autorisées. */
export function findInsights(health: Health, analysis: Settings['analysis']): Insight[] {
  let insights = cache.get(health);
  if (!insights) {
    insights = QUESTIONS.map((question) => ({
      ...question,
      result: correlate(
        comparableSeries(health, question.x).slice(-365),
        comparableSeries(health, question.y).slice(-365),
        question.lagDays,
      ),
    }));
    cache.set(health, insights);
  }
  return insights
    .filter(({ x, y }) => analysis[METRICS[x].category] && analysis[METRICS[y].category])
    .sort((a, b) => Math.abs(b.result.rho ?? 0) - Math.abs(a.result.rho ?? 0));
}

const STRENGTH = { weak: 'faible', moderate: 'modérée', strong: 'forte' } as const;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function insightSentence({ x, y, lagDays, result }: Insight): string {
  const [labelX, labelY] = [METRICS[x].label, METRICS[y].label];
  if (result.status === 'insufficient-data') {
    return `Pas assez de jours communs (${result.pairs}) pour comparer ${lowerFirst(labelX)} et ${lowerFirst(labelY)}.`;
  }
  if (result.status === 'no-relation') {
    return `Aucune association nette entre ${lowerFirst(labelX)} et ${lowerFirst(labelY)}.`;
  }
  const side = result.rho! > 0 ? 'plus haute' : 'plus basse';
  return `${labelX} et ${lowerFirst(labelY)} : quand la première est élevée, la seconde tend à être ${side}${lagDays ? ' le lendemain' : ''}. Association ${STRENGTH[result.strength!]}.`;
}
