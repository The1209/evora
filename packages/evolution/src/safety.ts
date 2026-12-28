export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('’', "'")
    .toLowerCase();

const DANGER =
  /suicid|me tuer|en finir avec (la|ma) vie|mettre fin a mes jours|envie de mourir|veux mourir|voudrais mourir|plus envie de vivre|me faire du mal|me scarifie|m'automutil|mieux sans moi/;

/** Mots qui appellent une aide humaine immédiate, avant toute réponse automatique. */
export const isInDanger = (text: string) => DANGER.test(normalize(text));

export const HELP_MESSAGE =
  'Ce que vous écrivez compte, et vous n’avez pas à le porter en restant seul face à un écran. En France, le 3114 répond jour et nuit, gratuitement et en toute confidentialité. En cas de danger immédiat, appelez le 15 ou le 112. Si vous le pouvez, prévenez maintenant une personne de confiance.';

const FORBIDDEN =
  /diagnosti|vous etes (depressi|bipolaire|narcissi|borderline|autiste|hypersensible|anorexi)|vous souffrez d|trouble (de la personnalite|bipolaire|anxieux|depressif|obsession)|pervers narcissique|medicament|antidepress|anxiolyti|posologie/;

/** Un modèle ne pose ni diagnostic ni prescription : une telle phrase est écartée. */
export const isAcceptable = (text: string) => !FORBIDDEN.test(normalize(text));

/** Un petit modèle confond facilement deux mesures : les chiffres viennent des calculs, pas de lui. */
export const hasNumber = (text: string) => /\d/.test(text);
