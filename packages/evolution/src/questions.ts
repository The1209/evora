import { epochDay } from './timeline';
import type { DayKey } from '@health/types';
import type { Theme } from './entries';

export interface Question {
  id: string;
  theme: Theme;
  text: string;
}

const list = (theme: Theme, questions: Record<string, string>): Question[] =>
  Object.entries(questions).map(([id, text]) => ({ id: `${theme}.${id}`, theme, text }));

/** L'identifiant relie les réponses d'une même question dans le temps : ne jamais le modifier. */
export const QUESTIONS: Question[] = [
  ...list('self', {
    values: 'Quelle valeur ai-je défendue récemment, même quand cela me coûtait ?',
    principles: 'Quel principe est-ce que je refuse de négocier ?',
    beliefs: 'Quelle conviction ai-je aujourd’hui, que je n’avais pas il y a cinq ans ?',
    motivation: 'Qu’est-ce qui me fait avancer quand personne ne regarde ?',
    aspirations: 'À quoi est-ce que j’aspire, sans oser le dire ?',
    strengths: 'Dans quelle situation récente ai-je été vraiment à mon aise ?',
    weaknesses: 'Qu’est-ce que je contourne plutôt que d’apprendre à le faire ?',
    fears: 'De quoi ai-je peur, et que ferais-je sans cette peur ?',
    needs: 'De quoi ai-je besoin pour me sentir bien, et que je demande rarement ?',
    limits: 'Quand ai-je dépassé mes limites, et comment l’ai-je su ?',
    habits: 'Quelle habitude me définit sans que je l’aie choisie ?',
    contradictions: 'Où mes actes contredisent-ils ce que je dis penser ?',
    decisions: 'Comment ai-je pris ma dernière décision importante ?',
    difficulty: 'Que fais-je en premier quand une difficulté surgit ?',
    failure: 'Que m’a appris mon dernier échec ?',
    success: 'Quelle réussite n’ai-je pas pris le temps de savourer ?',
    inner: 'Comment est-ce que je me parle quand je me trompe ?',
  }),
  ...list('relations', {
    listening: 'Quand ai-je écouté quelqu’un sans préparer ma réponse ?',
    empathy: 'Qui ai-je du mal à comprendre, et qu’est-ce que j’ignore de sa situation ?',
    assertion: 'Qu’ai-je gardé pour moi alors que j’aurais voulu le dire ?',
    limits: 'À quoi ai-je dit oui en pensant non ?',
    trust: 'À quoi est-ce que je reconnais que je peux faire confiance ?',
    conflict: 'Dans mon dernier désaccord, quelle était ma part ?',
    family: 'Qu’ai-je reçu de ma famille que je veux garder, ou laisser ?',
    friends: 'Avec qui suis-je pleinement moi-même ?',
    love: 'De quoi ai-je besoin dans une relation sentimentale ?',
    meeting: 'Qu’est-ce qui me retient d’aller vers de nouvelles personnes ?',
  }),
  ...list('work', {
    meaning: 'Qu’est-ce qui, dans mon travail, me donne de l’énergie ou m’en retire ?',
    ambition: 'Quelle ambition professionnelle est vraiment la mienne ?',
    stress: 'Dans quelles situations mon stress professionnel monte-t-il ?',
    confidence: 'À quel moment ai-je douté de ma légitimité ?',
    leadership: 'Quand ai-je aidé quelqu’un à mieux faire son travail ?',
    conflict: 'Comment est-ce que je réagis face à un désaccord professionnel ?',
    delegation: 'Qu’est-ce que je peine à confier, et que crains-je ?',
    responsibility: 'Quelle responsabilité m’attire, et laquelle me pèse ?',
    balance: 'Où se trouve ma limite entre travail et vie personnelle ?',
    future: 'Si rien ne changeait dans trois ans, que ressentirais-je ?',
  }),
  ...list('money', {
    relation: 'Quelle phrase sur l’argent ai-je entendue enfant, et y crois-je encore ?',
    habits: 'Quel achat récent m’a apporté une satisfaction durable ?',
    security: 'De combien de sécurité ai-je besoin pour me sentir libre ?',
    freedom: 'Que ferais-je de mon temps si l’argent n’était plus une contrainte ?',
    risk: 'Quel risque ai-je refusé, et l’ai-je regretté ?',
    enough: 'À partir de quand aurais-je assez ?',
    balance: 'Contre quoi est-ce que j’échange mon temps, et cela en vaut-il la peine ?',
  }),
  ...list('meaning', {
    matters: 'Qu’est-ce qui compte réellement pour moi ?',
    success: 'Quelle est ma définition de la réussite ?',
    happiness: 'À quoi ressemble un jour ordinaire où je suis heureux ou heureuse ?',
    freedom: 'Que veut dire être libre, pour moi ?',
    responsibilities: 'De qui et de quoi est-ce que je me sens responsable ?',
    sense: 'Quel sens ai-je envie de donner à ma vie ?',
    person: 'Quelle personne est-ce que je souhaite devenir ?',
    legacy: 'Qu’est-ce que je souhaite transmettre ?',
  }),
];

/** Une question par jour, la même toute la journée, sans tirage au hasard. */
export const questionOfTheDay = (today: DayKey): Question =>
  QUESTIONS[(epochDay(today) * 7) % QUESTIONS.length]!;
