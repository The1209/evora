import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/data/settings';
import { INITIAL_STATE, moveWidget, parseState } from '@/data/user-store';
import { toCsv } from './download';
import { createFormatter, formatMinutes, formatNumber, greeting } from './format';
import { parseNumber, searchable } from './parse';

describe('affichage', () => {
  const metric = createFormatter('metric', 'Europe/Paris');
  const imperial = createFormatter('imperial', 'Europe/Paris');

  it('affiche les durées et les nombres en français', () => {
    expect(formatMinutes(444)).toBe('7 h 24');
    expect(formatMinutes(59.7)).toBe('1 h 00');
    expect(formatMinutes(-35)).toBe('−35 min');
    expect(formatMinutes(-0.2)).toBe('0 min');
    expect(formatNumber(-0.04, 1)).toBe('0,0');
    expect(metric.delta('mass', -0.4)).toBe('−0,4 kg');
    expect(metric.delta('score', 3)).toBe('+3');
  });

  it("convertit vers le système impérial et respecte le fuseau de l'utilisateur", () => {
    expect(imperial.text('mass', 100)).toBe('220,5 lb');
    expect(imperial.text('kilometers', 10)).toBe('6,2 mi');
    expect(imperial.text('meters', 100)).toBe('328 ft');
    expect(imperial.pace(300)).toBe('8:03 /mi');
    expect(metric.pace(359.7)).toBe('6:00 /km');
    expect(metric.speed(10)).toBe('36,0 km/h');
    expect(imperial.speed(10)).toBe('22,4 mph');
    expect(metric.clock('2026-07-01T05:30:00Z')).toBe('07:30');
  });
});

describe('parseNumber', () => {
  it.each([
    ['12,5', 12.5],
    ['1 200', 1200],
    ['-3', -3],
    ['', null],
    ['12kg', null],
    ['1e9', null],
  ])('%s', (text, expected) => expect(parseNumber(text)).toBe(expected));
});

describe('greeting', () => {
  it("suit le fuseau du profil, pas celui de l'appareil", () => {
    const now = new Date('2026-12-28T09:00:00Z');
    expect(greeting(now, 'Europe/Paris')).toBe('Bonjour');
    expect(greeting(now, 'America/New_York')).toBe('Bonsoir');
  });
});

describe('searchable', () => {
  it('ignore casse, accents et ligatures', () => {
    expect(searchable('Œufs, Pâtes complètes')).toBe('oeufs, pates completes');
  });
});

describe('toCsv', () => {
  it('échappe les séparateurs et neutralise les formules', () => {
    const csv = toCsv(
      ['Nom', 'Valeur'],
      [
        ['a;"b"', 1.5],
        ['=HYPERLINK("x")', null],
      ],
    );
    expect(csv).toBe('\uFEFFNom;Valeur\r\n"a;""b""";1,5\r\n"\'=HYPERLINK(""x"")";\r\n');
  });
});

describe('état enregistré', () => {
  it.each([null, undefined, [], 'texte', 3])('repart de zéro si illisible : %s', (stored) => {
    expect(parseState(stored)).toEqual(INITIAL_STATE);
  });

  it('garde les champs valides et remplace les autres', () => {
    const state = parseState({
      settings: {
        profile: { birthDate: '1991-04-18', sex: 'male', heightCm: '181' },
        units: 'imperial',
        keyMetrics: 'x',
        widgets: [{ id: 'goals', isVisible: false, isWide: true }, { id: 'inconnu' }, null],
        notifications: { report: false },
      },
      entries: { meals: {}, water: [{ id: 'user-1', date: '2026-01-01', ml: 250 }] },
    });
    expect(state.settings.profile).toBeNull();
    expect(state.settings.units).toBe('imperial');
    expect(state.settings.keyMetrics).toEqual(DEFAULT_SETTINGS.keyMetrics);
    expect(state.settings.widgets[0]).toMatchObject({ id: 'goals', isVisible: false });
    expect(state.settings.widgets).toHaveLength(DEFAULT_SETTINGS.widgets.length);
    expect(state.settings.notifications).toMatchObject({ report: false, goal: true });
    expect(state.entries.meals).toEqual([]);
    expect(state.entries.water).toHaveLength(1);
  });

  it('allège l’ancienne disposition d’origine, mais respecte une disposition choisie', () => {
    const first = {
      widgets: DEFAULT_SETTINGS.widgets.map((widget) => ({ ...widget, isVisible: true })),
      keyMetrics: ['energySpent', 'energyIntake', 'sleepDuration', 'recovery', 'weight', 'bodyFat'],
    };
    const { settings } = parseState({ settings: first });
    expect(settings.widgets).toEqual(DEFAULT_SETTINGS.widgets);
    expect(settings.keyMetrics).toEqual(DEFAULT_SETTINGS.keyMetrics);
    const chosen = {
      widgets: first.widgets.map((widget) => ({ ...widget, isVisible: widget.id !== 'heart' })),
      keyMetrics: ['steps', ...first.keyMetrics.slice(1)],
    };
    expect(parseState({ settings: chosen }).settings).toMatchObject(chosen);
  });

  it('déplace un bloc sans dépasser les bords', () => {
    const { widgets } = DEFAULT_SETTINGS;
    expect(moveWidget(widgets, 'report', -1)).toBe(widgets);
    expect(moveWidget(widgets, 'report', 1)[1]!.id).toBe('report');
  });
});
