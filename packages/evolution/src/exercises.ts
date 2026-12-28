export const DOMAINS = [
  'Histoire',
  'Géographie',
  'Sciences',
  'Philosophie',
  'Économie',
  'Psychologie',
  'Technologie',
  'Littérature',
  'Art',
  'Langues',
  'Culture générale',
] as const;
export type Domain = (typeof DOMAINS)[number];

export interface QuizQuestion {
  question: string;
  choices: string[];
  /** Position de la bonne réponse. */
  answer: number;
  explanation: string;
}

/** Exercices de raisonnement rédigés et vérifiés à la main, disponibles sans IA. */
export const REASONING: QuizQuestion[] = [
  {
    question:
      'Une raquette et une balle coûtent 1,10 € ensemble. La raquette coûte 1 € de plus que la balle. Combien coûte la balle ?',
    choices: ['0,10 €', '0,05 €', '0,15 €'],
    answer: 1,
    explanation:
      'Si la balle coûtait 0,10 €, la raquette coûterait 1,10 € et l’ensemble 1,20 €. Avec 0,05 € et 1,05 €, le compte est bon. La première réponse venue mérite une vérification.',
  },
  {
    question:
      'Je cherche des avis sur un appareil que j’ai déjà envie d’acheter et je retiens surtout les bons. De quoi s’agit-il ?',
    choices: ['Biais de confirmation', 'Biais d’ancrage', 'Excès de confiance'],
    answer: 0,
    explanation:
      'Le biais de confirmation consiste à privilégier ce qui va dans le sens de ce que l’on pense déjà. Un bon remède : chercher d’abord ce qui ferait changer d’avis.',
  },
  {
    question:
      'Tous les musiciens de l’orchestre lisent la musique. Camille lit la musique. Que peut-on conclure ?',
    choices: [
      'Camille joue dans l’orchestre',
      'Camille ne joue pas dans l’orchestre',
      'On ne peut pas savoir',
    ],
    answer: 2,
    explanation:
      'La règle dit ce que font les musiciens de l’orchestre, pas que toutes les personnes lisant la musique en font partie.',
  },
  {
    question:
      'Les ventes de glaces et les noyades augmentent les mêmes mois. Quelle est la conclusion la plus prudente ?',
    choices: [
      'Les glaces provoquent des noyades',
      'Une cause commune, comme la chaleur, est possible',
      'C’est forcément un hasard',
    ],
    answer: 1,
    explanation:
      'Deux choses peuvent varier ensemble sans que l’une cause l’autre. L’été amène à la fois plus de glaces et plus de baignades.',
  },
  {
    question: 'Une pièce équilibrée est tombée cinq fois de suite sur pile. Au prochain lancer ?',
    choices: ['Face est plus probable', 'Pile est plus probable', 'Les deux sont aussi probables'],
    answer: 2,
    explanation:
      'La pièce n’a pas de mémoire : chaque lancer est indépendant des précédents. Croire le contraire s’appelle l’erreur du joueur.',
  },
  {
    question:
      '« Il ne m’a pas salué ce matin : il m’en veut. » Quelle partie de cette phrase est un fait ?',
    choices: ['Il ne m’a pas salué', 'Il m’en veut', 'Les deux'],
    answer: 0,
    explanation:
      'L’absence de salut s’observe. L’intention est une interprétation : distraction, fatigue ou hâte l’expliqueraient aussi bien.',
  },
  {
    question:
      'Un vendeur annonce d’abord 900 €, puis « descend » à 600 €. Pourquoi 600 € semble-t-il avantageux ?',
    choices: ['Biais d’ancrage', 'Biais de confirmation', 'Généralisation abusive'],
    answer: 0,
    explanation:
      'Le premier chiffre entendu sert de référence. Estimer soi-même la valeur avant de connaître le prix limite cet effet.',
  },
  {
    question: '« Deux de mes collègues ont raté ce concours, il est donc impossible. » Le défaut ?',
    choices: ['Une contradiction', 'Une généralisation abusive', 'Un raisonnement circulaire'],
    answer: 1,
    explanation:
      'Deux cas ne suffisent pas pour conclure sur l’ensemble. Le taux de réussite réel est une bien meilleure base.',
  },
];
