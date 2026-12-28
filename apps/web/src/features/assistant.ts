import {
  addDays,
  comparePeriods,
  estimateRecovery,
  inRange,
  linearTrend,
  mean,
  secondsPerKilometer,
} from '@health/analytics';
import type { MetricId } from '@health/types';
import type { Health } from '@/data/health';
import { DATA_CATEGORIES, type DataCategory, type Settings } from '@/data/settings';
import { formatDay, formatNumber, WEEKS_PER_MONTH, type Formatter } from '@/lib/format';
import { findInsights, insightSentence } from './insights';
import { baseline, comparableSeries, METRICS, metricSource } from './metrics';
import { RECOVERY_TEXT } from './reports';

export interface Answer {
  paragraphs: string[];
  table: { label: string; current: string; previous: string }[];
  chart: { metric: MetricId; days: number } | null;
  links: { href: string; label: string }[];
  period: string;
  sources: string[];
}

interface Context {
  health: Health;
  settings: Settings;
  format: Formatter;
}

export interface AssistantQuestion {
  id: string;
  text: string;
  uses: DataCategory[];
  answer: (context: Context) => Answer;
}

const range = (from: string, to: string) =>
  `Du ${formatDay.medium(from)} au ${formatDay.medium(to)}`;

/** Compare les `days` derniers jours à la période équivalente précédente. */
function compare({ health, format }: Context, metrics: MetricId[], days: number) {
  const from = addDays(health.today, -days);
  const to = addDays(health.today, -1);
  const rows = metrics.map((metric) => ({
    metric,
    ...comparePeriods(comparableSeries(health, metric), from, to),
  }));
  const show = (metric: MetricId, value: number | null) =>
    value === null ? 'Non mesuré' : format.text(METRICS[metric].quantity, value);
  return {
    rows,
    period: `${range(from, to)}, comparé aux ${days} jours précédents`,
    table: rows.map((row) => ({
      label: METRICS[row.metric].label,
      current: show(row.metric, row.current),
      previous: show(row.metric, row.previous),
    })),
  };
}

const sourcesOf = (health: Health, metrics: MetricId[]) => [
  ...new Set(metrics.map((metric) => metricSource(health, metric))),
];

export const QUESTIONS: AssistantQuestion[] = [
  {
    id: 'fatigue',
    text: 'Pourquoi suis-je plus fatigué cette semaine ?',
    uses: ['sleep', 'activity'],
    answer: (context) => {
      const metrics: MetricId[] = [
        'sleepDuration',
        'hrv',
        'restingHeartRate',
        'stress',
        'trainingLoad',
      ];
      const { rows, table, period } = compare(context, metrics, 7);
      const signals = rows.flatMap((row) => {
        const reference = baseline(context.health, row.metric, addDays(context.health.today, -7));
        if (row.difference === null || !reference) return [];
        const { direction, label } = METRICS[row.metric];
        const isWorse = direction === 'up' ? row.difference < 0 : row.difference > 0;
        // Une moyenne sur 7 jours varie moins qu'une journée : demi-écart type.
        return isWorse && Math.abs(row.difference) > reference.deviation / 2
          ? [label.toLowerCase()]
          : [];
      });
      return {
        paragraphs: [
          signals.length
            ? `Vos mesures ont évolué dans un sens défavorable sur : ${signals.join(', ')}. Cela peut accompagner une fatigue, sans en prouver la cause.`
            : 'Vos mesures ne montrent pas de dégradation nette cette semaine. Une fatigue ressentie peut avoir une origine que ces appareils ne mesurent pas.',
          'Si la fatigue persiste plusieurs semaines, parlez-en à un professionnel de santé.',
        ],
        table,
        chart: { metric: 'hrv', days: 42 },
        links: [{ href: '/recuperation', label: 'Voir la récupération' }],
        period,
        sources: sourcesOf(context.health, metrics),
      };
    },
  },
  {
    id: 'training',
    text: 'Quel entraînement serait adapté aujourd’hui ?',
    uses: ['sleep', 'activity'],
    answer: ({ health }) => {
      const recovery = estimateRecovery(health.days, health.nights, health.today);
      return {
        paragraphs: recovery
          ? [
              `Récupération estimée à ${recovery.score} sur 100, ${RECOVERY_TEXT[recovery.level].label.toLowerCase()} par rapport à vos habitudes. ${RECOVERY_TEXT[recovery.level].advice}`,
              'C’est une estimation indicative : vos sensations et une éventuelle douleur priment.',
            ]
          : [
              'Les mesures de la nuit manquent : impossible d’estimer votre récupération aujourd’hui.',
            ],
        table: [],
        chart: { metric: 'recovery', days: 28 },
        links: [{ href: '/recuperation', label: 'Voir le détail du calcul' }],
        period: `Nuit du ${formatDay.medium(health.today)}, comparée aux 42 jours précédents`,
        sources: sourcesOf(health, ['hrv', 'recovery']),
      };
    },
  },
  {
    id: 'performance',
    text: 'Est-ce que mes performances en course progressent ?',
    uses: ['activity'],
    answer: ({ health, format }) => {
      const { today } = health;
      const runs = health.activities.filter((activity) => activity.sport === 'run');
      const recent = inRange(runs, addDays(today, -60), today);
      const before = inRange(runs, addDays(today, -121), addDays(today, -61));
      const summary = (items: typeof runs) => ({
        pace: mean(items.map(secondsPerKilometer)),
        heart: mean(items.map((item) => item.averageHeartRate)),
      });
      const [a, b] = [summary(recent), summary(before)];
      const isEnough = recent.length >= 5 && before.length >= 5;
      const gain = a.pace && b.pace ? ((b.pace - a.pace) / b.pace) * 100 : 0;
      return {
        paragraphs: [
          !isEnough
            ? 'Il faut au moins cinq courses sur chaque période pour comparer.'
            : Math.abs(gain) < 1
              ? 'Votre allure moyenne est stable.'
              : `Votre allure moyenne est ${gain > 0 ? 'plus rapide' : 'plus lente'} de ${formatNumber(Math.abs(gain), 1)} %. À lire avec la fréquence cardiaque : une même allure à une fréquence plus basse est aussi un progrès.`,
          'Le relief, la météo et la part de séances intenses influencent ces moyennes.',
        ],
        table:
          isEnough && a.pace && b.pace && a.heart && b.heart
            ? [
                {
                  label: 'Allure moyenne',
                  current: format.pace(a.pace),
                  previous: format.pace(b.pace),
                },
                {
                  label: 'Fréquence cardiaque moyenne',
                  current: format.text('heartRate', a.heart),
                  previous: format.text('heartRate', b.heart),
                },
                {
                  label: 'Courses',
                  current: String(recent.length),
                  previous: String(before.length),
                },
              ]
            : [],
        chart: null,
        links: recent.slice(0, 3).map((run) => ({
          href: `/activite/${run.id}`,
          label: `${run.title}, ${formatDay.short(run.date)}`,
        })),
        period: `${range(addDays(today, -60), today)}, comparé aux deux mois précédents`,
        sources: sourcesOf(health, ['distance']),
      };
    },
  },
  {
    id: 'muscle',
    text: 'Comment évolue ma masse musculaire ?',
    uses: ['body'],
    answer: ({ health, format }) => {
      const from = addDays(health.today, -90);
      const trend = linearTrend(
        inRange(comparableSeries(health, 'muscleMass'), from, health.today),
      );
      return {
        paragraphs: [
          !trend
            ? 'Il n’y a pas assez de pesées sur trois mois pour dégager une tendance.'
            : trend.isSignificant
              ? `La tendance est de ${format.delta('mass', trend.perWeek * WEEKS_PER_MONTH)} par mois, d’après ${trend.samples} pesées.`
              : `La masse musculaire est stable : la variation reste dans la marge d’erreur des ${trend.samples} pesées.`,
          'L’impédancemétrie est sensible à l’hydratation : seule la tendance compte, pas une pesée isolée.',
        ],
        table: [],
        chart: { metric: 'muscleMass', days: 90 },
        links: [{ href: '/composition', label: 'Voir la composition corporelle' }],
        period: range(from, health.today),
        sources: sourcesOf(health, ['muscleMass']),
      };
    },
  },
  {
    id: 'sleep-factors',
    text: 'Quels facteurs semblent influencer ma récupération nocturne ?',
    uses: ['sleep', 'activity', 'nutrition'],
    answer: ({ health, settings }) => {
      const found = findInsights(health, settings.analysis).filter(
        (insight) => insight.result.status === 'relation',
      );
      return {
        paragraphs: [
          ...(found.length
            ? found.slice(0, 4).map(insightSentence)
            : ['Aucune association nette ne ressort de vos données.']),
          'Ce sont des associations observées, pas des causes démontrées.',
        ],
        table: [],
        chart: null,
        links: [{ href: '/bilan?vue=relations', label: 'Voir le détail des relations' }],
        period: range(addDays(health.today, -364), health.today),
        sources: sourcesOf(health, ['sleepDuration', 'hrv', 'alcohol']),
      };
    },
  },
  {
    id: 'dinner',
    text: 'Que devrais-je manger ce soir ?',
    uses: ['nutrition', 'body'],
    answer: ({ health, format }) => {
      const intake = health.intakeByDay.get(health.today);
      const weight = health.body.at(-1)?.weightKg;
      const target = weight ? weight * 1.6 : null;
      const protein = intake?.protein ?? null;
      const remaining = target && protein !== null ? Math.max(0, target - protein) : null;
      const ideas = health.foods
        .filter((food) => food.per100g.protein >= 9 && food.portionGrams >= 100)
        .sort((a, b) => b.per100g.protein * b.portionGrams - a.per100g.protein * a.portionGrams)
        .slice(0, 4)
        .map((food) => food.name.toLowerCase());
      return {
        paragraphs: [
          remaining === null
            ? `${intake ? 'Il me manque votre poids ou vos protéines du jour' : 'Aucun repas n’est noté aujourd’hui'} : je ne peux pas estimer ce qu’il vous manque.`
            : remaining < 10
              ? 'Votre repère de protéines est déjà couvert. Un dîner simple avec des légumes et un féculent selon votre faim convient.'
              : `Pour un repère d’environ 1,6 g de protéines par kg, il reste près de ${formatNumber(remaining)} g à répartir. Sources possibles : ${ideas.join(', ')}. Ajoutez des légumes et un féculent selon votre faim.`,
          'Ces repères généraux ne tiennent pas compte d’allergies ni d’un suivi médical.',
        ],
        table: intake
          ? [
              {
                label: 'Énergie',
                current: format.text('energy', intake.kcal),
                previous: '',
              },
              {
                label: 'Protéines',
                current: protein === null ? 'Non fourni' : format.text('grams', protein),
                previous: target ? `Repère : ${format.text('grams', target)}` : '',
              },
              {
                label: 'Fibres',
                current: intake.fiber === null ? 'Non fourni' : format.text('grams', intake.fiber),
                previous: 'Repère : 30 g',
              },
            ]
          : [],
        chart: null,
        links: [{ href: '/nutrition', label: 'Ouvrir le journal alimentaire' }],
        period: `Repas saisis le ${formatDay.medium(health.today)}`,
        sources: sourcesOf(health, ['protein', 'weight']),
      };
    },
  },
  {
    id: 'labs',
    text: 'Que contiennent mes dernières analyses sanguines ?',
    uses: ['medical'],
    answer: ({ health }) => {
      const date = health.labResults
        .map((result) => result.date)
        .sort()
        .at(-1);
      const results = health.labResults.filter((result) => result.date === date);
      const outside = results.filter(
        (result) =>
          (result.referenceLow !== null && result.value < result.referenceLow) ||
          (result.referenceHigh !== null && result.value > result.referenceHigh),
      );
      return {
        paragraphs: [
          !results.length
            ? 'Aucune analyse n’est enregistrée. Ajoutez vos résultats dans Santé & Analyses.'
            : outside.length
              ? `Hors de l’intervalle du laboratoire : ${outside.map((result) => result.label).join(', ')}. Un écart isolé ne suffit pas à conclure.`
              : `Aucun des ${results.length} résultats ne sort des intervalles saisis.`,
          'Seul un médecin peut les interpréter avec vos antécédents et vos symptômes.',
        ],
        table: results.map((result) => ({
          label: result.label,
          current: `${formatNumber(result.value, result.value % 1 ? 2 : 0)} ${result.unit}`,
          previous: `Réf. ${result.referenceLow ?? '…'} à ${result.referenceHigh ?? '…'}`,
        })),
        chart: null,
        links: [{ href: '/sante', label: 'Voir l’historique des marqueurs' }],
        period: date ? `Prélèvement du ${formatDay.medium(date)}` : 'Aucun prélèvement',
        sources: ['Saisie manuelle'],
      };
    },
  },
  {
    id: 'three-months',
    text: 'Quels changements observe-t-on depuis trois mois ?',
    uses: ['sleep', 'activity', 'body'],
    answer: (context) => {
      const metrics: MetricId[] = [
        'weight',
        'bodyFat',
        'sleepDuration',
        'restingHeartRate',
        'hrv',
        'trainingMinutes',
      ];
      const { rows, table, period } = compare(context, metrics, 90);
      const changed = rows.filter((row) => Math.abs(row.percent ?? 0) >= 2);
      return {
        paragraphs: [
          changed.length
            ? `Les moyennes qui ont le plus bougé : ${changed.map((row) => `${METRICS[row.metric].label.toLowerCase()} (${row.percent! > 0 ? '+' : ''}${formatNumber(row.percent!, 1)} %)`).join(', ')}.`
            : 'Vos moyennes sont restées stables, à moins de 2 % près.',
        ],
        table,
        chart: { metric: 'weight', days: 180 },
        links: [{ href: '/evolutions', label: 'Explorer les évolutions' }],
        period,
        sources: sourcesOf(context.health, metrics),
      };
    },
  },
];

/** Refuse de répondre si une catégorie nécessaire est désactivée dans les paramètres. */
export function answerQuestion(question: AssistantQuestion, context: Context): Answer {
  const blocked = question.uses.filter((category) => !context.settings.analysis[category]);
  if (blocked.length === 0) return question.answer(context);
  return {
    paragraphs: [
      `Cette réponse utilise des données que vous avez exclues des analyses : ${blocked.map((category) => DATA_CATEGORIES[category].toLowerCase()).join(', ')}.`,
    ],
    table: [],
    chart: null,
    links: [{ href: '/parametres#analyses', label: 'Modifier les autorisations' }],
    period: 'Aucune donnée consultée',
    sources: [],
  };
}
