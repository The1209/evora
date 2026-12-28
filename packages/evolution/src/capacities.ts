export interface Capacity {
  id: string;
  label: string;
  exercises: string[];
}

const capacity = (id: string, label: string, ...exercises: string[]): Capacity => ({
  id,
  label,
  exercises,
});

export const CAPACITIES: Capacity[] = [
  capacity(
    'discipline',
    'Discipline',
    'Choisissez une action de cinq minutes et faites-la chaque jour à la même heure, pendant une semaine.',
    'Avant de commencer, retirez de la pièce ce qui vous détourne d’habitude.',
  ),
  capacity(
    'patience',
    'Patience',
    'Dans une file d’attente, laissez le téléphone dans la poche et observez ce qui se passe en vous.',
    'Attendez un jour avant de répondre à un message qui vous agace.',
  ),
  capacity(
    'perseverance',
    'Persévérance',
    'Reprenez une chose abandonnée et écrivez précisément ce qui vous avait arrêté.',
    'Divisez un projet qui stagne jusqu’à trouver un pas faisable aujourd’hui.',
  ),
  capacity(
    'adaptability',
    'Adaptabilité',
    'Changez volontairement une routine, puis notez ce qui a été plus facile que prévu.',
    'Face à un imprévu, cherchez trois réactions possibles avant d’en choisir une.',
  ),
  capacity(
    'confidence',
    'Confiance en soi',
    'Notez trois situations que vous avez déjà traversées et ce que vous avez fait pour y parvenir.',
    'Donnez un avis en réunion ou en famille sans le précéder d’une excuse.',
  ),
  capacity(
    'courage',
    'Courage',
    'Faites cette semaine une chose utile que vous repoussez par crainte.',
    'Écrivez le pire résultat probable, puis ce que vous feriez s’il arrivait.',
  ),
  capacity(
    'communication',
    'Communication',
    'Reformulez ce que l’autre vient de dire avant de répondre, et demandez si c’est exact.',
    'Préparez une demande en une phrase : ce que je constate, ce que je ressens, ce que je demande.',
  ),
  capacity(
    'emotions',
    'Gestion des émotions',
    'Quand une émotion monte, nommez-la précisément et situez-la dans le corps.',
    'Notez ce qui s’est passé juste avant une réaction que vous regrettez.',
  ),
  capacity(
    'stress',
    'Gestion du stress',
    'Respirez lentement pendant trois minutes, l’expiration plus longue que l’inspiration.',
    'Séparez par écrit ce qui dépend de vous et ce qui n’en dépend pas.',
  ),
  capacity(
    'criticalThinking',
    'Esprit critique',
    'Cherchez le meilleur argument contre une opinion à laquelle vous tenez.',
    'Remontez à la source d’une information avant de la partager.',
  ),
  capacity(
    'autonomy',
    'Autonomie',
    'Essayez seul pendant vingt minutes avant de demander de l’aide, puis demandez précisément.',
    'Prenez une petite décision sans consulter personne.',
  ),
  capacity(
    'creativity',
    'Créativité',
    'Écrivez dix idées en dix minutes, sans en juger aucune.',
    'Associez deux domaines que vous aimez et cherchez ce qu’ils ont en commun.',
  ),
  capacity(
    'deciding',
    'Capacité de décision',
    'Fixez une échéance à une décision en attente et notez ce qui vous manque pour choisir.',
    'Demandez-vous si la décision est réversible. Si oui, essayez.',
  ),
  capacity(
    'listening',
    'Capacité d’écoute',
    'Dans une conversation, posez deux questions avant de parler de vous.',
    'Laissez deux secondes de silence après la dernière phrase de l’autre.',
  ),
  capacity(
    'leadership',
    'Leadership',
    'Demandez à quelqu’un ce qui l’aiderait, et faites-en une partie.',
    'Reconnaissez publiquement une contribution, avec un exemple précis.',
  ),
  capacity(
    'uncertainty',
    'Gestion de l’incertitude',
    'Notez une prévision et votre degré de certitude, puis relisez-la dans un mois.',
    'Écrivez ce que vous ferez dans les deux cas, au lieu de chercher lequel arrivera.',
  ),
];
