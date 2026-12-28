import { addDays, estimateRecovery, loadRatio } from '@health/analytics';
import {
  describeSession,
  planByRules,
  type AdviceId,
  type BriefingFact,
  type Moment,
} from '@health/evolution';
import type { DayKey, MetricId, Sport } from '@health/types';
import type { Health, UserEntries } from '@/data/health';
import type { Settings } from '@/data/settings';
import { formatMinutes, SPORT_LABELS, type Formatter } from '@/lib/format';
import { buildSituation } from './coach';
import { METRICS, valueOn } from './metrics';
import { activityReport, describeFact, type ReportFact } from './reports';

export interface BriefingInput {
  facts: BriefingFact[];
  /** Conseils possibles, du plus utile au moins utile. */
  advice: AdviceId[];
}

type Sentences = Record<'better' | 'worse' | 'usual' | 'unknown', string>;

const NIGHT: { metric: MetricId; label: string; sentences: Sentences }[] = [
  {
    metric: 'sleepDuration',
    label: 'Sommeil',
    sentences: {
      better: 'Vous avez dormi plus longtemps que d’habitude.',
      worse: 'Vous avez moins dormi que d’habitude.',
      usual: 'Vous avez dormi autant que d’habitude.',
      unknown: 'Votre nuit est enregistrée.',
    },
  },
  {
    metric: 'hrv',
    label: 'Variabilité cardiaque (VFC)',
    sentences: {
      better: 'Votre variabilité cardiaque est plus haute que d’habitude, plutôt bon signe.',
      worse:
        'Votre variabilité cardiaque est plus basse que d’habitude, un signe de fatigue possible.',
      usual: 'Votre variabilité cardiaque est dans vos habitudes.',
      unknown: 'Votre variabilité cardiaque est enregistrée.',
    },
  },
  {
    metric: 'restingHeartRate',
    label: 'Cœur au repos',
    sentences: {
      better: 'Votre cœur au repos bat plus lentement que d’habitude, plutôt bon signe.',
      worse: 'Votre cœur au repos bat plus vite que d’habitude, un signe de fatigue possible.',
      usual: 'Votre cœur au repos bat à son rythme habituel.',
      unknown: 'Votre fréquence cardiaque au repos est enregistrée.',
    },
  },
];

const TONES = { better: 'good', worse: 'watch' } as const;
const toneOf = (status: ReportFact['status']): BriefingFact['tone'] =>
  status === 'better' || status === 'worse' ? TONES[status] : 'neutral';

const RECOVERY = {
  low: { tone: 'watch', comment: 'basse', sentence: 'Votre récupération estimée est basse.' },
  moderate: { tone: 'neutral', comment: 'moyenne', sentence: 'Votre récupération est moyenne.' },
  high: { tone: 'good', comment: 'bonne', sentence: 'Votre récupération estimée est bonne.' },
} as const;

const SPORT_OF: Record<Sport, string> = {
  run: 'de course à pied',
  trail: 'de trail',
  ride: 'de vélo',
  hike: 'de randonnée',
  walk: 'de marche',
  swim: 'de natation',
  strength: 'de musculation',
  ski: 'de ski',
  team: 'de sport collectif',
  other: 'de sport',
};

const WATER_LOW = 1;
const PROTEIN_ENOUGH = 1.4;
const ALCOHOL_HIGH = 3;
const LOAD_HIGH = 1.3;
const MAX_FOODS = 4;

const joinWords = (words: string[]) =>
  words.length > 1 ? `${words.slice(0, -1).join(', ')} et ${words.at(-1)}` : (words[0] ?? '');

/**
 * Constats et conseils possibles pour un moment de la journée. Tout est calculé ici : le modèle ne reçoit
 * que les phrases, donc aucun chiffre à confondre.
 */
export function buildBriefing(
  health: Health,
  entries: Pick<UserEntries, 'feelings' | 'coachAdvice'>,
  settings: Pick<Settings, 'analysis' | 'sport'>,
  format: Formatter,
  date: DayKey,
  moment: Moment,
): BriefingInput {
  const { analysis } = settings;
  const facts: BriefingFact[] = [];
  const advice: AdviceId[] = [];
  const add = (
    fact: Partial<BriefingFact> & Pick<BriefingFact, 'key' | 'label' | 'value' | 'sentence'>,
  ) => facts.push({ comment: null, tone: 'neutral', isShared: true, ...fact });
  const value = (metric: MetricId) =>
    analysis[METRICS[metric].category] ? valueOn(health, metric, date) : null;
  const isStrava = (day: DayKey) =>
    health.activities.some((item) => item.date === day && item.source === 'strava');

  const recovery = analysis.sleep ? estimateRecovery(health.days, health.nights, date) : null;
  const ratio = analysis.activity ? loadRatio(health.days, date) : null;
  const sessions = analysis.activity ? health.activities.filter((item) => item.date === date) : [];

  const addSport = (day: DayKey, label: string, when: string) => {
    const items = analysis.activity ? health.activities.filter((item) => item.date === day) : [];
    for (const item of items) {
      const { headline } = activityReport(health, item, format);
      add({
        key: `sport-${item.id}`,
        label,
        value: `${SPORT_LABELS[item.sport]}, ${format.text('minutes', item.durationSeconds / 60)}`,
        comment: headline,
        sentence: `${when} une ${headline.toLowerCase().replace(' enregistrée', '')} ${SPORT_OF[item.sport]}.`,
        isShared: item.source !== 'strava',
      });
    }
  };

  /** Vrai si le programme prévoit du repos. */
  const addSession = (offset: number, label: string, when: string) => {
    if (!settings.sport || !analysis.activity) return false;
    const { situation } = buildSituation(health, entries, settings, settings.sport);
    const saved = entries.coachAdvice.find((item) => item.date === date);
    // Le programme part d'aujourd'hui : après minuit, celui de la veille n'est plus calculé.
    const planned = (saved?.days ?? (date === health.today ? planByRules(situation) : []))[offset];
    if (!planned) return false;
    const session = describeSession(planned.choice, situation);
    add({
      key: `plan-${offset}`,
      label,
      value: session ? `${session.sport}, ${formatMinutes(session.minutes)}` : 'Repos',
      comment: session?.title ?? null,
      sentence: session
        ? `${when}, le programme propose : ${session.sport.toLowerCase()}, ${session.title.toLowerCase()}.`
        : `${when}, le programme propose du repos.`,
    });
    return session === null;
  };

  let isShortNight = false;
  const addNight = ({ metric, label, sentences }: (typeof NIGHT)[number], prefix = '') => {
    const measured = value(metric);
    if (measured === null) return;
    const { status, baseline } = describeFact(health, metric, date);
    const { quantity } = METRICS[metric];
    const sentence = sentences[status === 'different' ? 'usual' : status];
    if (metric === 'sleepDuration') isShortNight = status === 'worse';
    add({
      key: metric,
      label,
      value: format.text(quantity, measured),
      comment: baseline
        ? `${status === 'usual' ? 'dans vos habitudes' : measured > baseline.mean ? 'plus que d’habitude' : 'moins que d’habitude'} (${format.text(quantity, baseline.mean)})`
        : null,
      tone: toneOf(status),
      sentence: prefix
        ? `${prefix}, ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`
        : sentence,
    });
  };

  if (moment === 'morning') {
    for (const item of NIGHT) addNight(item);
    if (recovery) {
      const { tone, comment, sentence } = RECOVERY[recovery.level];
      // L'estimation tient compte de la charge : une séance Strava récente y a donc contribué.
      const isShared = !Array.from({ length: 28 }, (_, i) => addDays(date, -i)).some(isStrava);
      add({
        key: 'recovery',
        label: 'Récupération',
        value: `${recovery.score} / 100`,
        comment,
        tone,
        sentence,
        isShared,
      });
    }
    addSport(addDays(date, -1), 'Hier', 'Hier, vous avez fait');
    const isRestDay = addSession(0, 'Séance conseillée', 'Aujourd’hui');
    if (ratio !== null && ratio > LOAD_HIGH) advice.push('easyDay');
    advice.push(
      isRestDay
        ? 'easyDay'
        : recovery
          ? ({ low: 'easyDay', moderate: 'steadyDay', high: 'goodDay' } as const)[recovery.level]
          : 'feelings',
    );
    if (isShortNight) advice.push('earlyNight');
  } else {
    addSport(date, 'Sport', 'Vous avez fait');
    const steps = value('steps');
    const usualSteps = describeFact(health, 'steps', date).baseline?.mean ?? null;
    if (steps !== null) {
      // La journée n'est pas finie : être en dessous n'est pas encore un constat.
      const isAbove = usualSteps !== null && steps >= usualSteps;
      add({
        key: 'steps',
        label: 'Pas',
        value: format.text('count', steps),
        comment: isAbove ? 'déjà plus que d’habitude' : null,
        tone: isAbove ? 'good' : 'neutral',
        sentence: isAbove ? 'Vous avez déjà marché plus que d’habitude.' : null,
      });
    }
    const intake = value('energyIntake');
    const protein = value('protein');
    const weight = health.body.findLast((item) => item.date <= date)?.weightKg ?? null;
    const perKilo = protein !== null && weight ? protein / weight : null;
    if (intake !== null) {
      const names = [...new Set(health.meals.filter((m) => m.date === date).map((m) => m.name))];
      const isEnough = perKilo !== null && perKilo >= PROTEIN_ENOUGH;
      const listed = names.slice(0, MAX_FOODS).filter((name) => !/\d/.test(name));
      add({
        key: 'food',
        label: 'Repas notés',
        value: [
          format.text('energy', intake),
          protein !== null && `${format.text('grams', protein)} de protéines`,
        ]
          .filter(Boolean)
          .join(', '),
        comment: names.length
          ? `${names.slice(0, MAX_FOODS).join(', ')}${names.length > MAX_FOODS ? '…' : ''}`
          : null,
        tone: isEnough ? 'good' : 'neutral',
        sentence: `${listed.length ? `Vous avez mangé, entre autres : ${joinWords(listed).toLowerCase()}.` : 'Vous avez noté vos repas.'}${isEnough ? ' Les protéines sont suffisantes.' : ''}`,
      });
    }
    const water = value('hydration');
    const isDry = water !== null && water < WATER_LOW;
    if (water !== null) {
      add({
        key: 'hydration',
        label: 'Eau',
        value: format.text('liters', water),
        comment: isDry ? 'peu pour l’instant' : null,
        tone: isDry ? 'watch' : 'neutral',
        sentence: isDry
          ? 'Vous avez peu bu pour l’instant.'
          : 'Vous avez bu au moins un litre d’eau.',
      });
    }
    const alcohol = value('alcohol') ?? 0;
    if (alcohol > 0) {
      const isHigh = alcohol >= ALCOHOL_HIGH;
      add({
        key: 'alcohol',
        label: 'Alcool',
        value: format.text('drinks', alcohol),
        comment: isHigh ? 'peut gêner la récupération de la nuit' : null,
        tone: isHigh ? 'watch' : 'neutral',
        sentence: isHigh
          ? 'L’alcool noté peut gêner la récupération de cette nuit.'
          : 'Vous avez noté un peu d’alcool.',
      });
      if (isHigh && moment === 'evening') advice.push('afterAlcohol');
    }
    const stress = moment === 'evening' ? describeFact(health, 'stress', date) : null;
    if (stress && value('stress') !== null && stress.status === 'worse') {
      add({
        key: 'stress',
        label: 'Stress mesuré',
        value: format.text('score', stress.value!),
        comment: 'plus que d’habitude',
        tone: 'watch',
        sentence: 'Votre montre a mesuré plus de stress que d’habitude.',
      });
    }
    const spent = moment === 'evening' ? value('energySpent') : null;
    if (spent !== null) {
      add({
        key: 'energySpent',
        label: 'Dépense estimée',
        value: format.text('energy', spent),
        sentence: null,
      });
    }
    addNight(NIGHT[0]!, 'La nuit dernière');
    if (facts.length && analysis.activity && health.activities.length && !sessions.length) {
      add({
        key: 'no-sport',
        label: 'Sport',
        value: 'Aucune séance',
        comment: 'enregistrée pour l’instant',
        sentence: 'Aucune séance de sport n’est enregistrée pour l’instant.',
      });
    }
    const isDemanding = sessions.some(
      (item) => (item.trainingLoad ?? 0) > 110 || item.durationSeconds >= 6000,
    );
    if (moment === 'day') {
      if (sessions.length) advice.push('refuel');
      else addSession(0, 'Séance conseillée', 'D’ici ce soir');
      if (isDry) advice.push('drink');
      if (recovery?.level === 'low') advice.push('easyDay');
      if (!sessions.length) advice.push('walk');
    } else {
      if (isDemanding || (ratio !== null && ratio > LOAD_HIGH)) advice.push('easyTomorrow');
      if (isDry) advice.push('drinkTomorrow');
      if (perKilo !== null && perKilo < 1) advice.push('protein');
      advice.push(isShortNight ? 'earlyNight' : 'regular');
      addSession(1, 'Demain', 'Demain');
    }
  }
  return { facts, advice: [...new Set(advice)] };
}
