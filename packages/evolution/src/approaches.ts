export const APPROACHES = {
  analysis: { label: 'Analyser', hint: 'Séparer les faits, les interprétations et ce qui manque' },
  introspection: { label: 'M’interroger', hint: 'Des questions pour mieux me comprendre' },
  contradiction: { label: 'Me contredire', hint: 'Contre-arguments et raccourcis de pensée' },
  decision: { label: 'Décider', hint: 'Comparer les options et leurs risques' },
  perspective: { label: 'Prendre du recul', hint: 'D’autres lectures de la même situation' },
  learning: { label: 'Apprendre', hint: 'Un concept utile et un exercice' },
  evolution: { label: 'Voir mon évolution', hint: 'Relier à mes écrits partagés' },
} as const;
export type Approach = keyof typeof APPROACHES;

export const BIASES = {
  confirmation: 'Biais de confirmation',
  overconfidence: 'Excès de confiance',
  anchoring: 'Biais d’ancrage',
  generalization: 'Généralisation abusive',
  contradiction: 'Raisonnement contradictoire',
  unverified: 'Interprétation non vérifiée',
  premature: 'Conclusion prématurée',
  emotion: 'Décision influencée par une émotion du moment',
} as const;
export type Bias = keyof typeof BIASES;

export const HISTORY_QUESTIONS = [
  'Comment ma manière de penser a-t-elle évolué ?',
  'Quelles difficultés ai-je réussi à surmonter ?',
  'Quelles erreurs ai-je tendance à reproduire ?',
  'Comment mes ambitions ont-elles changé ?',
  'Quelles valeurs sont devenues plus importantes pour moi ?',
  'Quelles décisions ont influencé ma trajectoire ?',
  'Qu’ai-je appris sur moi-même cette année ?',
];
