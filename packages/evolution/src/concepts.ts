const concept = (title: string, explanation: string, exercise: string) => ({
  title,
  explanation,
  exercise,
});

/** Notions rédigées à la main : l'assistant en choisit une, il n'en invente pas. */
export const CONCEPTS = {
  facts: concept(
    'Séparer le fait de l’interprétation',
    'Un fait s’observe et se vérifie. Une interprétation y ajoute une cause ou une intention. Les deux arrivent ensemble à l’esprit, d’où l’impression que l’interprétation est certaine.',
    'Écrivez la situation en deux colonnes : ce qu’une caméra aurait filmé, et ce que vous en avez conclu.',
  ),
  control: concept(
    'Ce qui dépend de moi',
    'Nos actes, nos paroles et nos choix dépendent de nous. L’avis des autres et le passé, non. L’énergie est mieux dépensée du premier côté.',
    'Listez ce qui vous préoccupe, entourez ce sur quoi vous pouvez agir et choisissez-en une seule chose.',
  ),
  iMessage: concept(
    'Parler en « je »',
    'Dire ce que l’on constate, ce que l’on ressent et ce que l’on demande expose moins l’autre au reproche qu’une phrase commençant par « tu ».',
    'Préparez une phrase : « Quand…, je ressens…, et j’aimerais… ». Dites-la à voix haute avant l’échange.',
  ),
  listening: concept(
    'L’écoute active',
    'Reformuler ce que l’on a compris avant de répondre permet de corriger un malentendu et montre à l’autre qu’il a été entendu.',
    'Lors du prochain échange délicat, commencez par : « Si je comprends bien… ».',
  ),
  boundaries: concept(
    'Poser une limite',
    'Une limite dit ce que l’on accepte et ce que l’on fera sinon. Elle décrit sa propre conduite, sans chercher à contrôler celle de l’autre.',
    'Formulez une limite simple et décidez à l’avance de votre réaction si elle n’est pas respectée.',
  ),
  confirmation: concept(
    'Le biais de confirmation',
    'On remarque et l’on retient plus facilement ce qui va dans le sens de ce que l’on croit déjà.',
    'Cherchez activement un élément qui irait contre votre conclusion actuelle.',
  ),
  sunkCost: concept(
    'Les coûts déjà engagés',
    'Le temps, l’argent ou les efforts passés ne reviendront pas, quel que soit le choix. Seules comptent les conséquences à venir.',
    'Demandez-vous : si je découvrais la situation aujourd’hui, est-ce que je m’y engagerais ?',
  ),
  reversible: concept(
    'Décision réversible ou non',
    'Une décision réversible peut se prendre vite et s’ajuster. Une décision difficile à défaire mérite plus de temps et d’avis.',
    'Classez votre décision, puis cherchez une version d’essai, plus petite et réversible.',
  ),
  smallStep: concept(
    'Le plus petit pas',
    'La motivation suit souvent l’action. Un pas très petit lève l’hésitation du départ et rend la suite plus facile.',
    'Trouvez une action de moins de cinq minutes et faites-la aujourd’hui.',
  ),
  selfTalk: concept(
    'Se parler comme à un proche',
    'On s’adresse souvent à soi avec une dureté que l’on n’aurait pour personne. Un ton plus juste n’empêche pas l’exigence et aide à recommencer.',
    'Écrivez ce que vous diriez à une personne que vous aimez dans la même situation, puis relisez-le pour vous.',
  ),
  generalization: concept(
    'Méfiez-vous de « toujours » et « jamais »',
    'Ces mots transforment quelques expériences en règle. Un seul contre-exemple suffit à rouvrir la question.',
    'Cherchez une fois où cela s’est passé autrement, et ce qui était différent.',
  ),
  pause: concept(
    'Laisser passer l’émotion avant de choisir',
    'Une émotion forte rétrécit l’attention. Elle signale ce qui compte, mais elle n’est pas une bonne conseillère sur le moment.',
    'Notez votre décision du moment, attendez une nuit et relisez-la avant d’agir.',
  ),
  values: concept(
    'Choisir selon ses valeurs',
    'Quand les arguments s’équilibrent, se demander quelle option ressemble le plus à la personne que l’on veut être aide à trancher.',
    'Notez trois valeurs importantes et regardez laquelle chaque option sert ou contredit.',
  ),
};
export type ConceptId = keyof typeof CONCEPTS;
