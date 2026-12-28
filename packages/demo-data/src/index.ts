import {
  ageOn,
  deduplicateActivities,
  restingMetabolicRate,
  scaleNutrients,
  weekdayIndex,
  zonedTimeToInstant,
  addDays,
} from '@health/analytics';
import type {
  BloodPressure,
  BodyMeasurement,
  DailySummary,
  DayKey,
  HealthDataset,
  LabResult,
  MealEntry,
  MealSlot,
  Profile,
  SleepNight,
  SourceId,
} from '@health/types';
import { buildRawActivities, demoRange } from './activities';
import { DEMO_FOODS } from './foods';
import { createRandom } from './random';

export { buildActivitySamples } from './activities';
export { buildSleepSegments } from './sleep';

export const DEMO_DAYS = 730;
export const DEMO_SOURCE_PRIORITY: SourceId[] = ['garmin', 'strava'];

export const DEMO_PROFILE: Profile = {
  firstName: 'Alex',
  birthDate: '1991-04-18',
  sex: 'male',
  heightCm: 181,
  maxHeartRate: 187,
  timeZone: 'Europe/Paris',
};

const round = (value: number, digits = 0) => Math.round(value * 10 ** digits) / 10 ** digits;

/** Écart du jour partagé entre sommeil, VFC et fréquence cardiaque, pour des relations plausibles. */
function alcoholOn(day: DayKey): number {
  const random = createRandom(`alcohol:${day}`);
  const isWeekend = [4, 5].includes(weekdayIndex(day));
  return random.chance(isWeekend ? 0.55 : 0.1) ? random.int(1, isWeekend ? 4 : 2) : 0;
}

function buildNight(date: DayKey, profile: Profile): SleepNight | null {
  const random = createRandom(`night:${date}`);
  if (random.chance(0.025)) return null; // Montre non portée.
  const alcohol = alcoholOn(addDays(date, -1));
  const isLateNight = [5, 6].includes(weekdayIndex(date));
  const bedtime = Math.round(random.normal(isLateNight ? 1442 : 1388, 24) + alcohol * 8);
  const asleep = Math.round(
    Math.max(300, random.normal(isLateNight ? 474 : 446, 32) - alcohol * 9),
  );
  const awake = Math.round(Math.max(6, random.normal(22, 7) + alcohol * 5));
  const deep = Math.round(asleep * Math.max(0.1, random.normal(0.19, 0.025) - alcohol * 0.008));
  const rem = Math.round(asleep * Math.max(0.1, random.normal(0.22, 0.025) - alcohol * 0.014));
  const startAt = zonedTimeToInstant(addDays(date, -1), bedtime, profile.timeZone);
  return {
    date,
    startAt,
    // Durée réelle ajoutée à l'instant : exacte aussi les nuits de changement d'heure.
    endAt: new Date(Date.parse(startAt) + (asleep + awake) * 60_000).toISOString(),
    source: 'garmin',
    sourceScore: Math.round(
      Math.min(
        98,
        Math.max(
          35,
          78 + (asleep - 440) * 0.12 + (deep / asleep - 0.18) * 160 - (awake - 20) * 0.5,
        ),
      ),
    ),
    minutes: { deep, rem, awake, light: asleep - deep - rem },
    awakenings: Math.min(Math.round(asleep / 95), Math.max(1, Math.round(awake / 9))),
    averageHeartRate: Math.round(random.normal(53, 1.6) + alcohol * 1.8),
    respirationRate: round(random.normal(13.8, 0.5), 1),
    oxygenSaturation: random.chance(0.9) ? Math.round(random.normal(95.6, 0.8)) : null,
    napMinutes: random.chance(0.05) ? random.int(15, 40) : 0,
  };
}

const MENUS: Record<Exclude<MealSlot, 'snack'>, string[][]> = {
  breakfast: [
    ['oats', 'yogurt', 'blueberries', 'almonds'],
    ['bread', 'eggs', 'apple'],
    ['yogurt', 'oats', 'banana'],
  ],
  lunch: [
    ['rice', 'chicken', 'broccoli', 'oil', 'apple'],
    ['lentils', 'salad', 'eggs', 'oil', 'bread'],
    ['pasta', 'beef', 'salad', 'oil', 'cheese'],
    ['rice', 'tofu', 'broccoli', 'oil', 'banana'],
  ],
  dinner: [
    ['salmon', 'potatoes', 'salad', 'oil', 'yogurt'],
    ['soup', 'bread', 'cheese', 'eggs', 'oil', 'apple'],
    ['chicken', 'pasta', 'broccoli', 'oil', 'chocolate'],
    ['tofu', 'rice', 'salad', 'oil', 'cheese'],
  ],
};

function buildMeals(date: DayKey, today: DayKey, trainingKcal: number): MealEntry[] {
  const random = createRandom(`meals:${date}`);
  if (date !== today && random.chance(0.08)) return []; // Journée non saisie.
  const appetite = random.normal(1.14, 0.1) + trainingKcal / 5500;
  const entries: MealEntry[] = [];
  const add = (slot: MealSlot, foodId: string) => {
    const food = DEMO_FOODS.find((item) => item.id === foodId)!;
    const grams = Math.round((food.portionGrams * appetite * random.between(0.9, 1.1)) / 5) * 5;
    entries.push({
      id: `demo-${date}-${slot}-${foodId}`,
      date,
      slot,
      foodId,
      name: food.name,
      grams,
      nutrients: scaleNutrients(food.per100g, grams),
      source: 'manual',
    });
  };
  for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
    if (date === today && slot === 'dinner') continue;
    const menus = MENUS[slot];
    for (const foodId of menus[random.int(0, menus.length - 1)]!) add(slot, foodId);
  }
  if (date !== today && random.chance(0.65)) {
    add('snack', random.chance(0.5) ? 'banana' : 'almonds');
    if (random.chance(0.35)) add('snack', 'chocolate');
  }
  return entries;
}

function weightOn(index: number): number {
  // Baisse lente, avec un plateau, sur la durée du jeu de données.
  const t = index / DEMO_DAYS;
  return 81.6 - 5.4 * t + 0.7 * Math.sin(t * Math.PI * 5);
}

function buildBody(days: DayKey[], profile: Profile): BodyMeasurement[] {
  return days.flatMap((date, index) => {
    const random = createRandom(`body:${date}`);
    if (index !== days.length - 1 && random.chance(0.35)) return [];
    const weightKg = round(weightOn(index) + random.normal(0, 0.4), 1);
    const bodyFatPercent = round(20.4 - 4.3 * (index / DEMO_DAYS) + random.normal(0, 0.45), 1);
    const lean = weightKg * (1 - bodyFatPercent / 100);
    return [
      {
        date,
        measuredAt: zonedTimeToInstant(date, random.int(410, 460), profile.timeZone),
        source: 'renpho' as const,
        weightKg,
        bodyFatPercent,
        muscleMassKg: round(lean * 0.949, 1),
        waterPercent: round((100 - bodyFatPercent) * 0.722, 1),
        boneMassKg: round(lean * 0.051, 1),
        visceralFat: Math.round(8.6 - 2 * (index / DEMO_DAYS)),
      },
    ];
  });
}

function buildLabResults(today: DayKey): LabResult[] {
  const markers: [
    string,
    string,
    string,
    string,
    number | null,
    number | null,
    number[],
    string,
  ][] = [
    [
      'ferritin',
      'Ferritine',
      'Fer',
      'µg/L',
      30,
      400,
      [58, 49, 41, 64],
      "Reflète les réserves en fer de l'organisme. Elle peut aussi s'élever en cas d'inflammation.",
    ],
    [
      'hemoglobin',
      'Hémoglobine',
      'Hématologie',
      'g/dL',
      13,
      17,
      [14.8, 14.6, 14.5, 14.9],
      "Protéine des globules rouges qui transporte l'oxygène.",
    ],
    [
      'vitamin-d',
      'Vitamine D (25-OH)',
      'Vitamines',
      'nmol/L',
      75,
      250,
      [52, 71, 63, 82],
      "Participe à la santé osseuse et musculaire. Varie avec les saisons et l'exposition au soleil.",
    ],
    [
      'ldl',
      'Cholestérol LDL',
      'Lipides',
      'g/L',
      null,
      1.6,
      [1.42, 1.36, 1.29, 1.21],
      "Transporte le cholestérol vers les tissus. L'objectif dépend du risque cardiovasculaire de chacun.",
    ],
    [
      'hdl',
      'Cholestérol HDL',
      'Lipides',
      'g/L',
      0.4,
      null,
      [0.51, 0.53, 0.56, 0.58],
      'Participe au retour du cholestérol vers le foie.',
    ],
    [
      'triglycerides',
      'Triglycérides',
      'Lipides',
      'g/L',
      null,
      1.5,
      [1.12, 0.98, 0.91, 0.84],
      "Graisses circulantes, sensibles au jeûne, à l'alcool et aux sucres.",
    ],
    [
      'glucose',
      'Glycémie à jeun',
      'Métabolisme',
      'g/L',
      0.7,
      1.1,
      [0.93, 0.91, 0.9, 0.88],
      'Concentration de glucose dans le sang après une nuit de jeûne.',
    ],
    [
      'creatinine',
      'Créatinine',
      'Fonction rénale',
      'mg/L',
      7,
      13,
      [9.8, 10.1, 10.4, 10.2],
      "Déchet musculaire éliminé par les reins, influencé par la masse musculaire et l'effort.",
    ],
    [
      'tsh',
      'TSH',
      'Thyroïde',
      'mUI/L',
      0.4,
      4,
      [2.1, 1.9, 2.2, 2],
      "Hormone qui régule l'activité de la thyroïde.",
    ],
    [
      'crp',
      'CRP',
      'Inflammation',
      'mg/L',
      null,
      5,
      [1.1, 0.8, 6.2, 0.9],
      "Marqueur d'inflammation. Une infection récente ou un effort intense peuvent l'élever.",
    ],
  ];
  return [-560, -380, -200, -24].flatMap((offset, sampleIndex) => {
    const date = addDays(today, offset);
    return markers.map(([marker, label, category, unit, low, high, values, explanation]) => ({
      id: `${marker}-${date}`,
      marker,
      label,
      category,
      value: values[sampleIndex]!,
      unit,
      referenceLow: low,
      referenceHigh: high,
      date,
      laboratory: 'Laboratoire fictif',
      documentName: `analyse-fictive-${date}.pdf`,
      explanation,
    }));
  });
}

function buildBloodPressure(today: DayKey): BloodPressure[] {
  return Array.from({ length: 26 }, (_, index) => {
    const date = addDays(today, -(25 - index) * 7);
    const random = createRandom(`pressure:${date}`);
    return {
      date,
      systolic: Math.round(random.normal(121, 4)),
      diastolic: Math.round(random.normal(75, 3)),
    };
  });
}

/** Jeu de données entièrement fictif et reproductible, se terminant à `today`. */
export function buildDemoDataset(today: DayKey): HealthDataset {
  const profile = DEMO_PROFILE;
  const dates = demoRange(today, DEMO_DAYS);
  const activities = deduplicateActivities(
    buildRawActivities(dates, today, profile),
    DEMO_SOURCE_PRIORITY,
  );
  const activityByDate = new Map(activities.map((activity) => [activity.date, activity]));
  const nights = dates.flatMap((date) => buildNight(date, profile) ?? []);
  const nightDates = new Set(nights.map((night) => night.date));

  const days = dates.map((date, index): DailySummary => {
    const random = createRandom(`day:${date}`);
    const isPartial = date === today;
    const elapsed = isPartial ? 0.62 : 1;
    const activity = activityByDate.get(date);
    const yesterdayLoad = activityByDate.get(addDays(date, -1))?.trainingLoad ?? 0;
    const alcohol = alcoholOn(addDays(date, -1));
    const worn = nightDates.has(date);
    const progress = index / DEMO_DAYS;
    const strain = alcohol * 2.6 + yesterdayLoad * 0.022;
    const isWorkday = weekdayIndex(date) < 5;
    const stress = Math.round(Math.max(12, random.normal(isWorkday ? 36 : 27, 5) + alcohol * 1.5));
    const hrvMs = Math.round(random.normal(56 + 7 * progress, 4.2) - strain);
    const steps =
      random.normal(isWorkday ? 7600 : 9000, 1500) + (activity?.sport === 'hike' ? 9000 : 0);
    const bodyBatteryMax = Math.round(
      Math.min(100, Math.max(40, 86 + (hrvMs - 56) * 1.1 + random.normal(0, 4))),
    );
    return {
      date,
      isPartial,
      steps: Math.round(Math.max(1800, steps) * elapsed),
      activeKcal: Math.round(
        (Math.max(1800, steps) * 0.042 + (activity?.activeKcal ?? 0)) * elapsed,
      ),
      restingKcal: Math.round(
        restingMetabolicRate(
          weightOn(index),
          profile.heightCm,
          ageOn(profile.birthDate, date),
          profile.sex,
        ) *
          1.12 *
          elapsed,
      ),
      restingHeartRate: worn
        ? Math.round(random.normal(52 - 3 * progress, 1.2) + strain * 0.32)
        : null,
      hrvMs: worn ? hrvMs : null,
      stress,
      bodyBatteryMax: worn ? bodyBatteryMax : null,
      bodyBatteryMin: worn
        ? Math.round(Math.max(5, bodyBatteryMax - random.normal(58, 7) * elapsed))
        : null,
      trainingLoad: activity?.trainingLoad ?? 0,
      hydrationMl: random.chance(0.06)
        ? null
        : Math.round((random.normal(2150, 330) * elapsed) / 50) * 50,
      alcoholUnits: isPartial ? null : alcoholOn(date),
    };
  });

  const syncedAt = zonedTimeToInstant(today, 485, profile.timeZone);
  return {
    isDemo: true,
    today,
    profile,
    days,
    nights,
    activities,
    meals: dates.flatMap((date) =>
      buildMeals(date, today, activityByDate.get(date)?.activeKcal ?? 0),
    ),
    foods: DEMO_FOODS,
    body: buildBody(dates, profile),
    labResults: buildLabResults(today),
    bloodPressure: buildBloodPressure(today),
    goals: [
      {
        id: 'demo-weight',
        metric: 'weight',
        cadence: 'trend',
        startValue: 78.4,
        target: 75,
        startDate: addDays(today, -150),
        deadline: addDays(today, 90),
      },
      {
        id: 'demo-sessions',
        metric: 'trainingMinutes',
        cadence: 'weekly',
        startValue: null,
        target: 240,
        startDate: addDays(today, -90),
        deadline: null,
      },
      {
        id: 'demo-sleep',
        metric: 'sleepDuration',
        cadence: 'daily',
        startValue: null,
        target: 7.5,
        startDate: addDays(today, -60),
        deadline: null,
      },
      {
        id: 'demo-hydration',
        metric: 'hydration',
        cadence: 'daily',
        startValue: null,
        target: 2,
        startDate: addDays(today, -60),
        deadline: null,
      },
      {
        id: 'demo-distance',
        metric: 'distance',
        cadence: 'monthly',
        startValue: null,
        target: 100,
        startDate: addDays(today, -60),
        deadline: null,
      },
    ],
    symptoms: [
      {
        id: 'demo-headache',
        type: 'Mal de tête',
        intensity: 2,
        date: addDays(today, -6),
        durationHours: 4,
        context: 'Après une journée sur écran',
        notes: '',
      },
      {
        id: 'demo-knee',
        type: 'Gêne au genou droit',
        intensity: 3,
        date: addDays(today, -19),
        durationHours: 30,
        context: 'Au lendemain d’une longue descente',
        notes: 'Disparue après deux jours de repos.',
      },
    ],
    care: [
      {
        id: 'demo-vitamin',
        kind: 'supplement',
        title: 'Vitamine D',
        detail: 'Exemple fictif, une prise par jour en hiver',
        date: addDays(today, -70),
      },
      {
        id: 'demo-appointment',
        kind: 'appointment',
        title: 'Bilan annuel, médecin généraliste',
        detail: 'Exemple fictif',
        date: addDays(today, 23),
      },
    ],
    connections: [
      {
        connectorId: 'garmin',
        source: 'garmin',
        label: 'Garmin Fenix 7',
        status: 'synced',
        lastSyncAt: syncedAt,
        categories: ['Activités', 'Sommeil', 'Fréquence cardiaque', 'VFC', 'Stress'],
      },
      {
        connectorId: 'renpho',
        source: 'renpho',
        label: 'RENPHO',
        status: 'synced',
        lastSyncAt: zonedTimeToInstant(today, 432, profile.timeZone),
        categories: ['Poids', 'Composition corporelle'],
      },
      {
        connectorId: 'strava',
        source: 'strava',
        label: 'Strava',
        status: 'expired',
        lastSyncAt: zonedTimeToInstant(addDays(today, -2), 1180, profile.timeZone),
        categories: ['Activités'],
      },
    ],
  };
}
