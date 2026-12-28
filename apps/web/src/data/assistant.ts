import { MEMORY_TOPICS, type MemoryTopic } from '@health/evolution';
import type { DayKey } from '@health/types';
import type {
  Approach,
  Briefing,
  Choice,
  CoachAdvice,
  CoachSituation,
  Moment,
  PersonalEntry,
} from '@health/evolution';
import { callApi } from './api';
import { newEntry, newNote, saveEntry } from './journal';

export interface AssistantStatus {
  /** `missing` : le serveur répond mais le modèle n'y est pas installé. */
  status: 'ready' | 'disabled' | 'unreachable' | 'missing';
  model: string | null;
}

export type AssistantState = AssistantStatus | 'loading';
let state: AssistantState = 'loading';
const listeners = new Set<() => void>();

export const assistantStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => state,
  getServerSnapshot: (): AssistantState => 'loading',
};

export async function refreshAssistant(): Promise<void> {
  const result = await callApi<AssistantStatus>('GET', 'assistant');
  state = result.isOk ? result.data : { status: 'unreachable', model: null };
  listeners.forEach((listener) => listener());
}

const MESSAGES: Record<string, string> = {
  assistant_disabled: 'L’assistant n’est pas activé sur ce serveur.',
  assistant_busy: 'L’assistant répond déjà à une autre demande. Patientez un instant.',
  model_failed: 'Le modèle n’a pas répondu correctement. Réessayez dans un instant.',
  too_short: 'Écrivez au moins une phrase pour que l’assistant puisse y réfléchir.',
  no_memory: 'Partagez au moins un autre écrit avec l’assistant pour voir une évolution.',
  not_shared: 'Cet écrit n’est pas partagé avec l’assistant.',
};
const messageOf = (code: string) => MESSAGES[code] ?? 'Le service ne répond pas. Réessayez.';

export type Outcome<T> = { data: T; error: null } | { data: null; error: string };

export const COACH_STEPS = [
  'Lecture de votre forme',
  'Choix des séances',
  'Explication jour par jour',
] as const;

/** Trois demandes successives : l'écran peut montrer l'étape en cours. */
export async function runCoach(
  situation: CoachSituation,
  onStep: (step: number) => void,
): Promise<Outcome<CoachAdvice>> {
  onStep(0);
  const read = await callApi<{ summary: string }>('POST', 'assistant/coach/read', { situation });
  if (!read.isOk) return { data: null, error: messageOf(read.code) };
  onStep(1);
  const { summary } = read.data;
  const plan = await callApi<{ choices: Choice[] }>('POST', 'assistant/coach/plan', {
    situation,
    summary,
  });
  if (!plan.isOk) return { data: null, error: messageOf(plan.code) };
  onStep(2);
  const advice = await callApi<CoachAdvice>('POST', 'assistant/coach/explain', {
    situation,
    summary,
    choices: plan.data.choices,
  });
  return advice.isOk
    ? { data: advice.data, error: null }
    : { data: null, error: messageOf(advice.code) };
}

/** Récapitulatif rédigé, ou `null` si le modèle n'est pas joignable. */
export async function writeBriefing(moment: Moment, facts: string[]) {
  const result = await callApi<Pick<Briefing, 'text' | 'model'>>('POST', 'assistant/briefing', {
    moment,
    facts,
  });
  return result.isOk ? result.data : null;
}

/**
 * Garde les phrases importantes d'un échange sous forme de souvenirs, relisibles et effaçables. Rend celles
 * qui viennent d'être retenues ; un échec ne gêne pas l'échange.
 */
export async function rememberFrom(entry: PersonalEntry, today: DayKey): Promise<string[]> {
  const result = await callApi<{ memories: { text: string; about: MemoryTopic }[] }>(
    'POST',
    'assistant/remember',
    { entryId: entry.id },
  );
  if (!result.isOk) return [];
  const kept: string[] = [];
  for (const { text, about } of result.data.memories) {
    const memory = newEntry('memory', entry.theme, today, {
      text,
      fields: { about: MEMORY_TOPICS[about], from: entry.id },
      isShared: true,
    });
    if ((await saveEntry(memory)) === 'saved') kept.push(text);
  }
  return kept;
}

/** Demande une réponse sur un écrit partagé et l'ajoute à sa suite, avec le message éventuel. */
export async function askAssistant(
  entry: PersonalEntry,
  approach: Approach,
  message: string,
): Promise<Outcome<{ help: string | null }>> {
  const result = await callApi<{ text: string; isHelp: boolean }>('POST', 'assistant/reflect', {
    entryId: entry.id,
    approach,
    message,
  });
  if (!result.isOk) return { data: null, error: messageOf(result.code) };
  const { text, isHelp } = result.data;
  const notes = [
    ...entry.notes,
    ...(message ? [newNote('me', message)] : []),
    ...(isHelp ? [] : [newNote('assistant', text)]),
  ];
  if (notes.length > entry.notes.length && (await saveEntry({ ...entry, notes })) !== 'saved') {
    return { data: null, error: 'La réponse n’a pas pu être enregistrée. Réessayez.' };
  }
  return { data: { help: isHelp ? text : null }, error: null };
}
