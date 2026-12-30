import { addDays, assembleDataset } from '@health/analytics';
import { buildTestDataset } from '@health/test-data';
import { describe, expect, it } from 'vitest';
import { FOODS } from '@/data/foods';
import { budgetOf, EMPTY_ENTRIES, mergeHealth, type UserEntries } from '@/data/health';
import { DEFAULT_SETTINGS } from '@/data/settings';
import { createFormatter } from '@/lib/format';
import { answerQuestion, QUESTIONS } from './assistant';
import { evaluateGoal } from './goals';
import { findInsights, insightSentence } from './insights';
import { baseline, comparableSeries, METRIC_LIST, metricSeries, metricSource } from './metrics';
import { buildNotifications } from './notifications';
import {
  activityReport,
  calendarPeriod,
  eveningReport,
  morningReport,
  periodReport,
} from './reports';

const TODAY = '2026-12-28';
const dataset = buildTestDataset(TODAY, FOODS);
const health = mergeHealth(dataset, EMPTY_ENTRIES, 'Alex');
const empty = assembleDataset({
  records: [],
  connections: [],
  profile: dataset.profile,
  today: TODAY,
});
const format = createFormatter('metric', 'Europe/Paris');
const settings = DEFAULT_SETTINGS;
const withEntries = (entries: Partial<UserEntries>) =>
  mergeHealth(dataset, { ...EMPTY_ENTRIES, ...entries }, 'Camille');

/** Formulations qui présenteraient une association comme une cause ou poseraient un diagnostic. */
const FORBIDDEN = /provoque|à cause de votre|prouve que|vous souffrez|diagnostic|vous êtes malade/i;

describe('mergeHealth', () => {
  it('ajoute les saisies sans modifier le jeu de données', () => {
    const before = dataset.days.at(-1)!.hydrationMl!;
    const merged = withEntries({
      water: [
        { id: 'user-1', date: TODAY, ml: 250 },
        { id: 'user-2', date: TODAY, ml: 500 },
      ],
    });
    expect(merged.days.at(-1)!.hydrationMl).toBe(before + 750);
    expect(dataset.days.at(-1)!.hydrationMl).toBe(before);
    expect(merged.profile.firstName).toBe('Camille');
  });

  it('distingue un jour sans alcool d’un jour non renseigné', () => {
    const merged = mergeHealth(
      empty,
      { ...EMPTY_ENTRIES, drinks: [{ id: 'user-1', date: TODAY, units: 0 }] },
      'Camille',
    );
    expect(merged.days.at(-1)!.alcoholUnits).toBe(0);
    expect(merged.days.at(-2)!.alcoholUnits).toBeNull();
  });
});

describe('compte sans aucune donnée', () => {
  const nothing = mergeHealth(empty, EMPTY_ENTRIES, 'Camille');

  it('ne présente aucune valeur, zéro compris', () => {
    for (const { id } of METRIC_LIST) {
      expect(metricSeries(nothing, id).every((point) => point.value === null)).toBe(true);
      expect(metricSource(nothing, id)).not.toBe('');
    }
    expect(buildNotifications(nothing, settings, budgetOf(EMPTY_ENTRIES))).toEqual([]);
    expect(
      findInsights(nothing, settings.analysis).some((i) => i.result.status === 'relation'),
    ).toBe(false);
  });

  it('répond à chaque question sans rien inventer', () => {
    const yesterday = addDays(TODAY, -1);
    const texts = [
      ...QUESTIONS.flatMap((question) => {
        const { paragraphs, table } = answerQuestion(question, {
          health: nothing,
          settings,
          format,
        });
        return [...paragraphs, ...table.flatMap(Object.values)];
      }),
      ...Object.values(morningReport(nothing, yesterday, format)).filter(
        (v) => typeof v === 'string',
      ),
      ...eveningReport(nothing, yesterday, format)!.advice,
    ];
    expect(texts.join(' ')).not.toMatch(/NaN|undefined|null|Infinity/);
  });
});

describe('indicateurs', () => {
  it('ont une valeur par jour et excluent la journée en cours des cumuls', () => {
    for (const metric of METRIC_LIST) {
      expect(metricSeries(health, metric.id)).toHaveLength(health.days.length);
      expect(comparableSeries(health, metric.id).at(-1)!.date).toBe(
        metric.isCumulative ? addDays(TODAY, -1) : TODAY,
      );
    }
  });

  it("n'établissent pas d'habitude sans historique", () => {
    expect(baseline(health, 'hrv', health.days[5]!.date)).toBeNull();
    expect(baseline(health, 'hrv', TODAY)).not.toBeNull();
  });
});

describe('bilans quotidiens', () => {
  const unworn = health.days.find((day, index) => index > 60 && day.hrvMs === null)!;

  it('signale les données manquantes sans rien inventer', () => {
    const report = morningReport(health, unworn.date, format);
    expect(report.headline).toMatch(/non estimable/);
    expect(report.missing).toContain('Durée du sommeil');
    expect(report.positives.concat(report.cautions).join()).not.toMatch(/Variabilité cardiaque/);
  });

  it('ne produit pas de bilan du soir pour une journée en cours', () => {
    expect(eveningReport(health, TODAY, format)).toBeNull();
    expect(eveningReport(health, addDays(TODAY, -1), format)).not.toBeNull();
  });

  it('ne calcule pas de bilan énergétique sans repas saisi', () => {
    const empty = health.days.find((day) => !day.isPartial && !health.intakeByDay.has(day.date))!;
    const report = eveningReport(health, empty.date, format)!;
    expect(report.headline).toMatch(/non saisi/);
    expect(report.missing).toContain('Apport calorique');
  });

  it('reste prudent dans ses formulations, sur 200 jours', () => {
    for (const { date } of health.days.slice(-200, -1)) {
      const reports = [morningReport(health, date, format), eveningReport(health, date, format)!];
      for (const report of reports) {
        const text = [
          report.headline,
          ...report.positives,
          ...report.cautions,
          ...report.advice,
        ].join(' ');
        expect(text).not.toMatch(FORBIDDEN);
        expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
      }
    }
  });
});

describe('bilans de période', () => {
  it('calcule les bornes civiles', () => {
    expect(calendarPeriod('week', TODAY, 0)).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(calendarPeriod('month', TODAY, -1)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(calendarPeriod('quarter', TODAY, 0)).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(calendarPeriod('month', '2026-03-31', -13)).toEqual({
      from: '2025-02-01',
      to: '2025-02-28',
    });
    expect(calendarPeriod('year', TODAY, -1)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });

  it("n'inclut que des jours complets", () => {
    expect(periodReport(health, calendarPeriod('week', TODAY, 0))).toBeNull();
    expect(periodReport(health, calendarPeriod('month', TODAY, 0))).toMatchObject({
      comparedTo: '2026-12-27',
      isOngoing: true,
      days: 27,
    });
    expect(periodReport(health, calendarPeriod('year', TODAY, -5))).toBeNull();
  });
});

describe('analyse de séance', () => {
  it("ne compare qu'à des séances antérieures du même sport", () => {
    for (const activity of health.activities.slice(0, 60)) {
      const report = activityReport(health, activity, format);
      expect(
        report.similar.every((item) => item.sport === activity.sport && item.date < activity.date),
      ).toBe(true);
      expect(report.details.join(' ')).not.toMatch(/NaN|undefined|null/);
    }
  });
});

describe('relations', () => {
  it('formule des associations, jamais des causes', () => {
    const insights = findInsights(health, settings.analysis);
    expect(insights.some((insight) => insight.result.status === 'relation')).toBe(true);
    for (const insight of insights) expect(insightSentence(insight)).not.toMatch(FORBIDDEN);
  });

  it('respecte les catégories exclues', () => {
    const insights = findInsights(health, { ...settings.analysis, nutrition: false });
    expect(
      insights.some((insight) => insight.x === 'alcohol' || insight.x === 'energyIntake'),
    ).toBe(false);
  });
});

describe('questions', () => {
  it.each(QUESTIONS.map((question) => [question.text, question] as const))('%s', (_, question) => {
    const answer = answerQuestion(question, { health, settings, format });
    const text = [...answer.paragraphs, ...answer.table.flatMap(Object.values)].join(' ');
    expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
    expect(text).not.toMatch(FORBIDDEN);
    expect(answer.period).not.toBe('');
    expect(answer.sources.length).toBeGreaterThan(0);
  });

  it('ne consulte pas une catégorie désactivée', () => {
    const question = QUESTIONS.find((item) => item.id === 'labs')!;
    const answer = answerQuestion(question, {
      health,
      settings: { ...settings, analysis: { ...settings.analysis, medical: false } },
      format,
    });
    expect(answer.sources).toEqual([]);
    expect(answer.table).toEqual([]);
  });
});

describe('objectifs', () => {
  it('évalue chaque objectif', () => {
    for (const goal of health.goals) {
      const status = evaluateGoal(health, goal);
      expect(status.progress).toBeGreaterThanOrEqual(0);
      expect(status.progress).toBeLessThanOrEqual(100);
      expect(status.history.length).toBeGreaterThan(0);
    }
  });

  it('compte la journée en cours dans un cumul hebdomadaire', () => {
    const run = { ...health.activities[0]!, date: TODAY, durationSeconds: 1800 };
    const withRun = mergeHealth(
      { ...dataset, activities: [run, ...dataset.activities] },
      EMPTY_ENTRIES,
      'Alex',
    );
    // Le 28 décembre 2026 est un lundi : seule cette séance compte.
    expect(
      evaluateGoal(
        withRun,
        health.goals.find((goal) => goal.id === 'test-sessions')!,
      ).current,
    ).toBe(30);
  });
});

describe('notifications', () => {
  it('respecte les catégories choisies', () => {
    const items = buildNotifications(
      health,
      {
        ...settings,
        notifications: { ...settings.notifications, activity: false },
      },
      budgetOf(EMPTY_ENTRIES),
    );
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((item) => item.kind === 'activity')).toBe(false);
  });

  it("n'expose aucune valeur de mesure", () => {
    for (const item of buildNotifications(health, settings, budgetOf(EMPTY_ENTRIES))) {
      expect(`${item.title} ${item.detail}`).not.toMatch(/\d\s?(kg|bpm|ms|kcal|%)/);
    }
  });
});
