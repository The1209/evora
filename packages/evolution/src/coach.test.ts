import { addDays } from '@health/analytics';
import { describe, expect, it } from 'vitest';
import {
  describeSession,
  enforcePlan,
  explainDay,
  parseSportProfile,
  planByRules,
  readForm,
  splitChoice,
  type CoachSituation,
  type SportProfile,
} from './index';

const TODAY = '2026-12-28';
const PROFILE: SportProfile = {
  sports: [{ sport: 'tennis', perWeek: 3 }],
  level: 'regular',
  goal: 'performance',
  days: [0, 1, 2, 3, 4, 5, 6],
  notes: '',
};
const situation = (values: Partial<CoachSituation> = {}): CoachSituation => ({
  today: TODAY,
  profile: PROFILE,
  recovery: 75,
  loadRatio: 1,
  sleepMinutes: 450,
  usualSleepMinutes: 450,
  hrvMs: null,
  usualHrvMs: null,
  restingHeartRate: null,
  usualRestingHeartRate: null,
  fatigue: null,
  soreness: null,
  energy: null,
  stress: null,
  sessions: [],
  ...values,
});
const choices = (input: CoachSituation) => planByRules(input).map(({ choice }) => choice);
const session = (offset: number, values = {}) => ({
  date: addDays(TODAY, offset),
  sport: 'swim' as const,
  minutes: 40,
  load: null,
  ...values,
});

describe('forme', () => {
  it('retient le signal le plus prudent', () => {
    expect(readForm(situation()).form).toBe('fresh');
    expect(readForm(situation({ recovery: 55 })).form).toBe('steady');
    expect(readForm(situation({ recovery: 90, soreness: 5 })).form).toBe('tired');
    expect(readForm(situation({ sleepMinutes: 300 })).form).toBe('tired');
    expect(readForm(situation({ loadRatio: 1.7 })).form).toBe('tired');
  });

  it('dit ne pas savoir sans aucune mesure', () => {
    const input = situation({ recovery: null, sleepMinutes: null, usualSleepMinutes: null });
    expect(readForm(input)).toEqual({ form: 'unknown', reasons: [] });
    expect(choices(input).some((choice) => choice.endsWith('hard'))).toBe(false);
  });
});

describe('programme', () => {
  it('propose des séances du sport pratiqué', () => {
    const swim = { ...PROFILE, sports: [{ sport: 'swim' as const, perWeek: 3 }] };
    const of = (profile: SportProfile) =>
      choices(situation({ profile }))
        .filter((choice) => choice !== 'rest')
        .map((choice) => splitChoice(choice)![0]);
    expect(new Set(of(PROFILE))).toEqual(new Set(['tennis']));
    expect(new Set(of(swim))).toEqual(new Set(['swim']));
    expect(of(PROFILE)).toHaveLength(3);
    const input = situation({ profile: swim });
    expect(describeSession('swim:easy', input)?.title).toBe('Technique de nage');
    expect(describeSession('tennis:easy', situation())?.title).toBe('Technique et toucher');
  });

  it('impose le repos puis une reprise progressive en cas de fatigue', () => {
    const input = situation({
      fatigue: 5,
      profile: { ...PROFILE, sports: [{ sport: 'run', perWeek: 7 }], level: 'advanced' },
    });
    const wanted = Array.from({ length: 7 }, () => 'run:hard' as const);
    expect(
      enforcePlan(input, wanted)
        .slice(0, 5)
        .map(({ choice }) => choice),
    ).toEqual(['rest', 'run:easy', 'run:moderate', 'run:hard', 'run:easy']);
  });

  it('ne laisse jamais deux jours intenses se suivre, ni un sport étranger au profil', () => {
    const plan = enforcePlan(situation(), ['tennis:hard', 'tennis:hard', 'run:easy']);
    expect(plan[0]!.choice).toBe('tennis:hard');
    expect(plan[1]).toMatchObject({ choice: 'tennis:easy', limit: 'afterHard' });
    expect(plan.slice(2).every(({ choice }) => choice === 'rest')).toBe(true);
  });

  it('respecte les jours possibles, la semaine et la séance déjà faite', () => {
    const weekend = planByRules(situation({ profile: { ...PROFILE, days: [5, 6] } }));
    expect(weekend.slice(0, 5).every(({ limit }) => limit === 'unavailable')).toBe(true);
    const done = planByRules(situation({ sessions: [session(0)] }));
    expect(done[0]).toMatchObject({ choice: 'rest', limit: 'trained' });
    const full = planByRules(situation({ sessions: [session(-6), session(-3), session(-2)] }));
    expect(full[0]).toMatchObject({ choice: 'rest', limit: 'weekly' });
    const streak = planByRules(
      situation({
        sessions: [session(-1), session(-2), session(-3)],
        profile: { ...PROFILE, sports: [{ sport: 'swim', perWeek: 6 }] },
      }),
    );
    expect(streak[0]!.limit).toBe('streak');
  });

  it('allège après une séance bien plus chargée que d’habitude', () => {
    const sessions = [
      session(-9, { load: 50 }),
      session(-6, { load: 50 }),
      session(-1, { load: 200 }),
    ];
    const plan = enforcePlan(situation({ sessions }), ['tennis:hard']);
    expect(plan[0]).toMatchObject({ choice: 'tennis:easy', limit: 'afterHard' });
    const long = enforcePlan(situation({ sessions: [session(-1, { minutes: 180 })] }), [
      'tennis:hard',
    ]);
    expect(long[0]!.choice).toBe('tennis:easy');
  });

  it('écarte l’intensité lors d’une reprise', () => {
    const input = situation({ profile: { ...PROFILE, goal: 'comeback' } });
    expect(enforcePlan(input, ['tennis:hard'])[0]).toMatchObject({
      choice: 'tennis:moderate',
      limit: 'comeback',
    });
  });

  it('règle la durée sur les séances habituelles et explique chaque jour', () => {
    const sessions = [-3, -8, -12].map((offset) => session(offset, { minutes: 60 }));
    const input = situation({ sessions });
    expect(describeSession('swim:moderate', input)?.minutes).toBe(60);
    expect(describeSession('swim:easy', input)?.minutes).toBe(50);
    expect(describeSession('rest', input)).toBeNull();
    for (const day of planByRules(input)) expect(explainDay(day, input)).toMatch(/\.$/);
  });
});

describe('profil sportif', () => {
  it('relit un profil valide et redemande un profil abîmé', () => {
    expect(parseSportProfile(PROFILE)).toEqual(PROFILE);
    for (const value of [
      null,
      'tennis',
      {},
      { ...PROFILE, level: 'expert' },
      { ...PROFILE, days: [] },
      { ...PROFILE, sports: [{ sport: 'inconnu', perWeek: 2 }] },
    ]) {
      expect(parseSportProfile(value)).toBeNull();
    }
  });
});
