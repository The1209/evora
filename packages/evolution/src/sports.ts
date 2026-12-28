import type { Sport } from '@health/types';

export type Intensity = 'easy' | 'moderate' | 'hard';
export type SportLevel = 'beginner' | 'regular' | 'advanced';

interface SessionTemplate {
  title: string;
  content: string;
  purpose: string;
  minutes: number;
}

interface SportSpec {
  label: string;
  /** Disciplines des montres qui comptent comme ce sport. */
  recorded: Sport[];
  sessions: Record<Intensity, SessionTemplate>;
}

const session = (
  minutes: number,
  title: string,
  content: string,
  purpose: string,
): SessionTemplate => ({ minutes, title, content, purpose });

const endurance = (place: string): Record<Intensity, SessionTemplate> => ({
  easy: session(
    40,
    'Endurance facile',
    `${place} à une allure où vous pouvez parler sans effort.`,
    'entretenir l’endurance tout en récupérant',
  ),
  moderate: session(
    60,
    'Endurance soutenue',
    `${place} avec trois blocs de 8 min à allure soutenue, 3 min faciles entre les blocs.`,
    'tenir un effort plus longtemps',
  ),
  hard: session(
    55,
    'Fractionné',
    '15 min d’échauffement, 6 fois 2 min vite et 2 min lentes, puis 10 min de retour au calme.',
    'développer la puissance aérobie',
  ),
});

const racket = (partner: string): Record<Intensity, SessionTemplate> => ({
  easy: session(
    45,
    'Technique et toucher',
    `Gammes de régularité et service, sans course à fond${partner}.`,
    'travailler le geste sans fatigue',
  ),
  moderate: session(
    75,
    'Schémas de jeu',
    'Échanges dirigés, déplacements latéraux et service-retour, pauses complètes.',
    'installer des automatismes de jeu',
  ),
  hard: session(
    90,
    'Match ou points à haute intensité',
    'Sets joués, ou séries de points courts avec récupération brève.',
    'préparer les efforts répétés et explosifs du match',
  ),
});

const team = (): Record<Intensity, SessionTemplate> => ({
  easy: session(
    40,
    'Technique individuelle',
    'Conduite, passes et précision, sans sprint ni contact.',
    'garder le toucher de balle en récupérant',
  ),
  moderate: session(
    75,
    'Entraînement collectif',
    'Jeux réduits et circuits de passes, intensité contrôlée.',
    'travailler le jeu et le placement',
  ),
  hard: session(
    90,
    'Match ou sprints répétés',
    'Match, ou 2 séries de 6 sprints de 20 m avec 30 s de repos.',
    'répéter des efforts explosifs',
  ),
});

export const SPORTS = {
  run: { label: 'Course à pied', recorded: ['run'], sessions: endurance('Course') },
  trail: {
    label: 'Trail',
    recorded: ['trail'],
    sessions: {
      ...endurance('Course sur sentier'),
      hard: session(
        60,
        'Côtes',
        '20 min d’échauffement, 8 montées de 1 min 30 avec descente en trottinant, puis 10 min faciles.',
        'gagner en force dans les montées',
      ),
    },
  },
  ride: { label: 'Vélo', recorded: ['ride'], sessions: endurance('Vélo') },
  swim: {
    label: 'Natation',
    recorded: ['swim'],
    sessions: {
      easy: session(
        35,
        'Technique de nage',
        'Éducatifs, respiration et glisse, par longueurs de 50 m avec repos.',
        'améliorer l’efficacité du geste, sans choc pour les articulations',
      ),
      moderate: session(
        50,
        'Endurance en bassin',
        '4 fois 300 m à allure régulière, 45 s de repos, mouvement propre jusqu’au bout.',
        'tenir une allure sans perdre la technique',
      ),
      hard: session(
        50,
        'Séries rapides',
        '400 m d’échauffement, 10 fois 50 m vite avec 30 s de repos, 200 m souples.',
        'développer la vitesse et la tolérance à l’effort',
      ),
    },
  },
  tennis: { label: 'Tennis', recorded: [], sessions: racket('') },
  padel: { label: 'Padel', recorded: [], sessions: racket(', avec un partenaire') },
  badminton: { label: 'Badminton', recorded: [], sessions: racket('') },
  football: { label: 'Football', recorded: ['team'], sessions: team() },
  basketball: { label: 'Basket', recorded: ['team'], sessions: team() },
  handball: { label: 'Handball', recorded: ['team'], sessions: team() },
  rugby: { label: 'Rugby', recorded: ['team'], sessions: team() },
  volleyball: { label: 'Volley', recorded: ['team'], sessions: team() },
  strength: {
    label: 'Musculation',
    recorded: ['strength'],
    sessions: {
      easy: session(
        35,
        'Mobilité et charges légères',
        '2 séries de 12 sur les grands mouvements, charge légère, sans aller à l’échec.',
        'entretenir la technique et la mobilité',
      ),
      moderate: session(
        55,
        'Renforcement général',
        '3 séries de 8 à 10, en gardant 2 à 3 répétitions en réserve.',
        'développer la force sans fatigue excessive',
      ),
      hard: session(
        65,
        'Force',
        '4 à 5 séries de 4 à 6 sur deux grands mouvements, 3 min de repos.',
        'gagner en force maximale',
      ),
    },
  },
  climbing: {
    label: 'Escalade',
    recorded: [],
    sessions: {
      easy: session(
        50,
        'Volume facile',
        'Voies ou blocs largement sous votre niveau, placement des pieds.',
        'affiner la technique sans user les doigts',
      ),
      moderate: session(
        75,
        'Continuité',
        'Enchaînements de voies proches de votre niveau, repos complet entre les essais.',
        'tenir plus longtemps sur le mur',
      ),
      hard: session(
        75,
        'Blocs à votre limite',
        'Peu d’essais, très intenses, 3 à 5 min de repos entre chacun.',
        'développer la force spécifique',
      ),
    },
  },
  combat: {
    label: 'Sport de combat',
    recorded: [],
    sessions: {
      easy: session(
        45,
        'Technique à vide',
        'Déplacements et enchaînements lents, sans opposition.',
        'soigner le geste et la coordination',
      ),
      moderate: session(
        60,
        'Travail à thème',
        'Reprises souples avec un partenaire, intensité convenue.',
        'appliquer la technique en mouvement',
      ),
      hard: session(
        75,
        'Assauts',
        'Reprises intenses avec repos court, retour au calme complet.',
        'préparer l’opposition réelle',
      ),
    },
  },
  dance: {
    label: 'Danse',
    recorded: [],
    sessions: {
      easy: session(
        40,
        'Barre et placement',
        'Mouvements lents et étirements actifs.',
        'soigner la précision',
      ),
      moderate: session(
        60,
        'Cours complet',
        'Échauffement, technique et variation.',
        'progresser techniquement',
      ),
      hard: session(
        75,
        'Répétition intense',
        'Chorégraphies enchaînées et sauts.',
        'gagner en résistance',
      ),
    },
  },
  yoga: {
    label: 'Yoga, Pilates',
    recorded: [],
    sessions: {
      easy: session(
        30,
        'Séance douce',
        'Respiration et postures tenues confortablement.',
        'se détendre et s’assouplir',
      ),
      moderate: session(
        50,
        'Séance dynamique',
        'Enchaînements continus, équilibre et gainage.',
        'renforcer le tronc',
      ),
      hard: session(
        65,
        'Séance exigeante',
        'Postures de force et gainage prolongé.',
        'développer la force et le contrôle',
      ),
    },
  },
  hike: { label: 'Randonnée', recorded: ['hike', 'walk'], sessions: endurance('Marche') },
  ski: { label: 'Ski', recorded: ['ski'], sessions: endurance('Ski') },
  other: {
    label: 'Autre sport',
    recorded: ['other'],
    sessions: {
      easy: session(
        40,
        'Séance facile',
        'Effort léger et travail technique.',
        'pratiquer sans se fatiguer',
      ),
      moderate: session(
        60,
        'Séance habituelle',
        'Votre séance ordinaire, sans chercher la limite.',
        'progresser régulièrement',
      ),
      hard: session(
        60,
        'Séance intense',
        'Efforts brefs et intenses, récupération complète.',
        'repousser vos limites',
      ),
    },
  },
} satisfies Record<string, SportSpec>;

export type CoachSport = keyof typeof SPORTS;
export const sportSpec = (sport: CoachSport): SportSpec => SPORTS[sport];

export const SPORT_GOALS = {
  health: 'Rester en forme',
  endurance: 'Gagner en endurance',
  performance: 'Préparer une compétition',
  strength: 'Gagner en force',
  comeback: 'Reprendre après un arrêt',
} as const;
export type SportGoal = keyof typeof SPORT_GOALS;

export const SPORT_LEVELS: Record<SportLevel, string> = {
  beginner: 'Débutant',
  regular: 'Régulier',
  advanced: 'Confirmé',
};

export interface SportProfile {
  sports: { sport: CoachSport; perWeek: number }[];
  level: SportLevel;
  goal: SportGoal;
  /** Jours possibles, 0 = lundi. */
  days: number[];
  /** Précisions libres : match, matériel, contrainte. */
  notes: string;
}

/** `null` si le profil enregistré est absent ou illisible : il est alors redemandé. */
export function parseSportProfile(value: unknown): SportProfile | null {
  if (typeof value !== 'object' || value === null) return null;
  const { sports, level, goal, days, notes } = value as Partial<SportProfile>;
  if (!Array.isArray(sports) || !Array.isArray(days) || typeof notes !== 'string') return null;
  if (!level || !(level in SPORT_LEVELS) || !goal || !(goal in SPORT_GOALS)) return null;
  const known = sports.filter(
    (item) => item?.sport in SPORTS && Number.isInteger(item.perWeek) && item.perWeek > 0,
  );
  return known.length && days.length ? { sports: known, level, goal, days, notes } : null;
}
