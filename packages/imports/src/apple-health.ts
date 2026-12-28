import type {
  ActivityRecord,
  DailyNutrition,
  Nutrients,
  SleepSegment,
  SleepStage,
} from '@health/types';
import type { Collector } from './collector';
import { instantKey } from './collector';
import { sportFromLabel } from './track-files';
import { createXmlScanner, readAttributes } from './xml';

/** Plusieurs appareils comptent les mêmes pas : on garde le plus complet, sans additionner. */
const TOTALS = {
  StepCount: 'steps',
  ActiveEnergyBurned: 'activeKcal',
  BasalEnergyBurned: 'restingKcal',
} as const;
const AVERAGES = {
  RestingHeartRate: 'restingHeartRate',
  HeartRateVariabilitySDNN: 'hrvMs',
} as const;

const NUTRIENTS = {
  DietaryEnergyConsumed: 'kcal',
  DietaryProtein: 'protein',
  DietaryCarbohydrates: 'carbs',
  DietaryFatTotal: 'fat',
  DietaryFiber: 'fiber',
  DietarySugar: 'sugar',
} as const;

const STAGES: Record<string, SleepStage> = {
  AsleepDeep: 'deep',
  AsleepCore: 'light',
  AsleepREM: 'rem',
  AsleepUnspecified: 'asleep',
  Asleep: 'asleep',
  Awake: 'awake',
};

/** Au-delà, deux périodes de sommeil sont distinctes : une nuit et une sieste. */
const SESSION_GAP_MINUTES = 120;
const MINUTE = 60_000;

/** `2024-05-01 07:12:33 +0200` */
const toTime = (text = '') =>
  Date.parse(
    `${text.slice(0, 10)}T${text.slice(11, 19)}${text.slice(20, 23)}:${text.slice(23, 25)}`,
  );

const inKcal = (value: number, unit = '') => (/kj/i.test(unit) ? value / 4.184 : value);
const inKg = (value: number, unit = '') =>
  unit === 'lb'
    ? value * 0.45359237
    : unit === 'g'
      ? value / 1000
      : unit === 'st'
        ? value * 6.35029318
        : value;
const inGrams = (value: number, unit = '') =>
  value * ({ kg: 1000, mg: 0.001, oz: 28.349523125, lb: 453.59237 }[unit] ?? 1);
const inMeters = (value: number, unit = '') =>
  value * ({ km: 1000, mi: 1609.344, cm: 0.01, ft: 0.3048, yd: 0.9144 }[unit] ?? 1);
const round = (value: number, digits = 0) => Math.round(value * 10 ** digits) / 10 ** digits;

interface Phase {
  stage: SleepStage;
  start: number;
  end: number;
  /** Jour local de fin, tel qu'écrit par Apple. */
  day: string;
}

function toSessions(phases: Phase[]): Phase[][] {
  const sessions: Phase[][] = [];
  let end = -Infinity;
  for (const phase of phases.sort((a, b) => a.start - b.start)) {
    if (phase.end <= end) continue;
    if (phase.start - end > SESSION_GAP_MINUTES * MINUTE) sessions.push([]);
    // Deux phases ne se recouvrent jamais dans le résultat : aucune minute n'est comptée deux fois.
    sessions.at(-1)!.push({ ...phase, start: Math.max(phase.start, end) });
    end = phase.end;
  }
  return sessions;
}

const lengthOf = (session: Phase[], stages?: SleepStage[]) =>
  session.reduce(
    (total, { stage, start, end }) =>
      (stages ? stages.includes(stage) : stage !== 'awake')
        ? total + (end - start) / MINUTE
        : total,
    0,
  );

function addNights(phasesBySource: Map<string, Phase[]>, collector: Collector) {
  const byDay = new Map<string, Phase[][][]>();
  for (const phases of phasesBySource.values()) {
    const days = new Map<string, Phase[][]>();
    for (const session of toSessions(phases)) {
      if (!lengthOf(session)) continue;
      const day = session.at(-1)!.day;
      days.set(day, [...(days.get(day) ?? []), session]);
    }
    for (const [day, sessions] of days) byDay.set(day, [...(byDay.get(day) ?? []), sessions]);
  }
  const detail = (sessions: Phase[][]) => lengthOf(sessions.flat(), ['deep', 'light', 'rem']);
  const total = (sessions: Phase[][]) => lengthOf(sessions.flat());
  for (const [date, candidates] of byDay) {
    // Un seul appareil par nuit : celui qui détaille les phases, sinon le plus complet.
    const [sessions = []] = candidates.sort((a, b) => detail(b) - detail(a) || total(b) - total(a));
    const [night, ...naps] = sessions.sort((a, b) => lengthOf(b) - lengthOf(a));
    if (!night) continue;
    const start = night[0]!.start;
    const minutes = { deep: 0, light: 0, rem: 0, asleep: 0, awake: 0 };
    const segments = night.map(({ stage, ...phase }): SleepSegment => {
      minutes[stage] += (phase.end - phase.start) / MINUTE;
      return {
        stage,
        startMinute: round((phase.start - start) / MINUTE, 1),
        durationMinutes: round((phase.end - phase.start) / MINUTE, 1),
      };
    });
    for (const stage of Object.keys(minutes) as SleepStage[])
      minutes[stage] = round(minutes[stage]);
    collector.add('apple-health', {
      kind: 'night',
      key: date,
      data: {
        date,
        startAt: new Date(start).toISOString(),
        endAt: new Date(night.at(-1)!.end).toISOString(),
        sourceScore: null,
        minutes,
        awakenings: segments.some((segment) => segment.stage === 'awake')
          ? segments.filter((segment) => segment.stage === 'awake').length
          : null,
        segments: segments.length <= 500 ? segments : [],
        averageHeartRate: null,
        respirationRate: null,
        oxygenSaturation: null,
        napMinutes: round(naps.reduce((sum, nap) => sum + lengthOf(nap), 0)),
      },
    });
  }
}

/** Une seule application par jour, la plus complète : deux journaux décrivent les mêmes repas. */
function addNutrition(
  intakes: Map<string, { date: string; app: string; values: Partial<Nutrients> }>,
  collector: Collector,
) {
  const best = new Map<string, Omit<DailyNutrition, 'source'>>();
  for (const { date, app, values } of intakes.values()) {
    const kcal = round(values.kcal ?? 0);
    if (!kcal || kcal <= (best.get(date)?.kcal ?? 0)) continue;
    const grams = (value: number | undefined) => (value === undefined ? null : round(value, 1));
    best.set(date, {
      date,
      app: app.slice(0, 100),
      kcal,
      protein: grams(values.protein),
      carbs: grams(values.carbs),
      fat: grams(values.fat),
      fiber: grams(values.fiber),
      sugar: grams(values.sugar),
    });
  }
  for (const [date, data] of best) {
    collector.add('apple-health', { kind: 'nutrition', key: date, data });
  }
}

type Attributes = Record<string, string>;

function readWorkout(workout: Attributes, statistics: Attributes[], ascent: string | undefined) {
  const start = toTime(workout.startDate);
  const end = toTime(workout.endDate);
  if (!(end > start)) return null;
  const find = (pattern: RegExp) => statistics.find((item) => pattern.test(item.type ?? ''));
  const amount = (text: string | undefined) => {
    const value = text ? Number.parseFloat(text) : NaN;
    return Number.isFinite(value) && value > 0 ? value : null;
  };
  const distance = find(/Distance/);
  const meters = inMeters(
    amount(distance?.sum) ?? amount(workout.totalDistance) ?? 0,
    distance?.unit ?? workout.totalDistanceUnit,
  );
  const energy = find(/ActiveEnergyBurned/);
  const kcal = amount(energy?.sum) ?? amount(workout.totalEnergyBurned);
  const heart = find(/HeartRate$/);
  const [average, maximum] = [amount(heart?.average), amount(heart?.maximum)];
  const [gain, gainUnit] = (ascent ?? '').split(' ');
  const seconds =
    (amount(workout.duration) ?? 0) *
    ({ min: 60, s: 1, sec: 1, hr: 3600 }[workout.durationUnit ?? 'min'] ?? 60);
  return {
    sport: sportFromLabel(workout.workoutActivityType ?? ''),
    date: workout.startDate!.slice(0, 10),
    startAt: new Date(start).toISOString(),
    durationSeconds: Math.round(seconds || (end - start) / 1000),
    distanceMeters: meters ? Math.round(meters) : null,
    elevationGainMeters: amount(gain) ? Math.round(inMeters(Number(gain), gainUnit)) : null,
    activeKcal: kcal && Math.round(inKcal(kcal, energy?.unit ?? workout.totalEnergyBurnedUnit)),
    averageHeartRate: average && Math.round(average),
    maxHeartRate: maximum && Math.round(maximum),
    vo2Max: null,
    heartRateHistogram: null,
  } satisfies Omit<ActivityRecord, 'externalId' | 'title'>;
}

/** Export complet de l'app Santé, lu au fil de l'eau. */
export function readAppleHealth(collector: Collector) {
  const totals = new Map<string, number>();
  const averages = new Map<string, { sum: number; count: number }>();
  const phases = new Map<string, Phase[]>();
  const weights = new Map<string, { weight?: Attributes; fat?: Attributes }>();
  const intakes = new Map<string, { date: string; app: string; values: Partial<Nutrients> }>();
  let isInCorrelation = false;
  let workout: { attributes: Attributes; statistics: Attributes[]; ascent?: string } | null = null;
  let isHealthExport = false;

  const closeWorkout = () => {
    const data = workout && readWorkout(workout.attributes, workout.statistics, workout.ascent);
    if (data) collector.addActivity('apple-health', data);
    workout = null;
  };

  const readRecord = (source: string) => {
    const type = /\btype="HK(?:Quantity|Category)TypeIdentifier(\w+)"/.exec(source)?.[1] ?? '';
    if (type in TOTALS || type in AVERAGES) {
      const record = readAttributes(source);
      const value = Number(record.value);
      const day = record.startDate?.slice(0, 10);
      if (!day || !Number.isFinite(value)) return;
      if (type in AVERAGES) {
        const key = `${day}|${type}`;
        const entry = averages.get(key) ?? { sum: 0, count: 0 };
        averages.set(key, { sum: entry.sum + value, count: entry.count + 1 });
      } else {
        const key = `${day}|${type}|${record.sourceName}`;
        const amount = type === 'StepCount' ? value : inKcal(value, record.unit);
        totals.set(key, (totals.get(key) ?? 0) + amount);
      }
    } else if (type in NUTRIENTS) {
      // Un aliment est écrit deux fois : dans son groupe `Correlation`, puis seul.
      if (isInCorrelation) return;
      const { startDate, sourceName: app = '', value, unit } = readAttributes(source);
      const date = startDate?.slice(0, 10);
      const amount = value ? Number(value) : NaN;
      if (!date || !(amount >= 0)) return;
      const name = NUTRIENTS[type as keyof typeof NUTRIENTS];
      const key = `${date}|${app}`;
      const intake = intakes.get(key) ?? { date, app, values: {} };
      intake.values[name] =
        (intake.values[name] ?? 0) +
        (name === 'kcal' ? inKcal(amount, unit) : inGrams(amount, unit));
      intakes.set(key, intake);
    } else if (type === 'SleepAnalysis') {
      const record = readAttributes(source);
      const stage = STAGES[(record.value ?? '').replace('HKCategoryValueSleepAnalysis', '')];
      const [start, end] = [toTime(record.startDate), toTime(record.endDate)];
      if (!stage || !(end > start)) return;
      const name = record.sourceName ?? '';
      const phase = { stage, start, end, day: record.endDate!.slice(0, 10) };
      const existing = phases.get(name);
      if (existing) existing.push(phase);
      else phases.set(name, [phase]);
    } else if (type === 'BodyMass' || type === 'BodyFatPercentage') {
      const record = readAttributes(source);
      const key = `${record.sourceName}|${record.startDate?.slice(0, 16)}`;
      const entry = weights.get(key) ?? {};
      entry[type === 'BodyMass' ? 'weight' : 'fat'] = record;
      weights.set(key, entry);
    }
  };

  const scan = createXmlScanner((tag) => {
    if (tag.name === 'HealthData') isHealthExport = true;
    if (tag.name === 'Correlation') isInCorrelation = !tag.isClosing && !tag.isSelfClosing;
    if (tag.name === 'Record' && !tag.isClosing) readRecord(tag.source);
    else if (tag.name === 'Workout') {
      if (tag.isClosing) closeWorkout();
      else {
        workout = { attributes: readAttributes(tag.source), statistics: [] };
        if (tag.isSelfClosing) closeWorkout();
      }
    } else if (workout && tag.name === 'WorkoutStatistics' && !tag.isClosing) {
      workout.statistics.push(readAttributes(tag.source));
    } else if (workout && tag.name === 'MetadataEntry' && !tag.isClosing) {
      const { key, value } = readAttributes(tag.source);
      if (key === 'HKElevationAscended') workout.ascent = value;
    }
  });

  return (chunk: Uint8Array, isFinal: boolean) => {
    scan(chunk, isFinal);
    if (!isFinal) return;
    if (!isHealthExport) throw new Error('Ce XML ne vient pas d’Apple Santé');
    const best = new Map<string, number>();
    for (const [key, value] of totals) {
      const field = key.split('|', 2).join('|');
      best.set(field, Math.max(best.get(field) ?? 0, value));
    }
    for (const [key, value] of best) {
      const [day, type] = key.split('|') as [string, keyof typeof TOTALS];
      collector.addToDay('apple-health', day, { [TOTALS[type]]: Math.round(value) });
    }
    for (const [key, { sum, count }] of averages) {
      const [day, type] = key.split('|') as [string, keyof typeof AVERAGES];
      collector.addToDay('apple-health', day, { [AVERAGES[type]]: Math.round(sum / count) });
    }
    addNights(phases, collector);
    addNutrition(intakes, collector);
    for (const { weight, fat } of weights.values()) {
      const weightKg = round(inKg(Number(weight?.value), weight?.unit), 2);
      const time = toTime(weight?.startDate);
      if (!(weightKg >= 1 && weightKg <= 500) || Number.isNaN(time)) continue;
      const share = fat ? Number(fat.value) : NaN;
      collector.add('apple-health', {
        kind: 'body',
        key: instantKey(time),
        data: {
          date: weight!.startDate!.slice(0, 10),
          measuredAt: new Date(time).toISOString(),
          weightKg,
          bodyFatPercent: share > 0 ? round(share <= 1 ? share * 100 : share, 1) : null,
          muscleMassKg: null,
          waterPercent: null,
          boneMassKg: null,
          visceralFat: null,
        },
      });
    }
  };
}
