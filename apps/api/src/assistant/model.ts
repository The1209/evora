import { z } from 'zod';

/** Réponse au-delà de laquelle un petit modèle s'égare. */
const MAX_TOKENS = 700;
const TIMEOUT_MS = 150_000;

export class ModelError extends Error {}

const answerSchema = z.object({ message: z.object({ content: z.string() }) });

/**
 * Interroge le modèle hébergé, au format Ollama. La réponse suit un schéma imposé, puis est revalidée :
 * rien de ce qu'écrit un modèle n'est tenu pour sûr.
 */
export async function askModel<T>(
  { url, model, fetch }: { url: string; model: string; fetch: typeof globalThis.fetch },
  { system, user, schema }: { system: string; user: string; schema: z.ZodType<T> },
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(new URL('/api/chat', url), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model,
        stream: false,
        // Les modèles qui réfléchissent à voix haute dépasseraient la longueur permise.
        ...(/qwen3|deepseek-r1|gpt-oss/.test(model) && { think: false }),
        format: z.toJSONSchema(schema),
        options: { temperature: 0.3, num_predict: MAX_TOKENS, num_ctx: 8192 },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
  } catch (error) {
    throw new ModelError('Modèle injoignable', { cause: error });
  }
  if (!response.ok) throw new ModelError(`Le modèle répond ${response.status}`);
  try {
    const { message } = answerSchema.parse(await response.json());
    return schema.parse(JSON.parse(message.content));
  } catch (error) {
    throw new ModelError('Réponse du modèle illisible', { cause: error });
  }
}

/** Noms des modèles installés, ou `null` si le serveur ne répond pas. */
export async function installedModels(
  url: string,
  fetch: typeof globalThis.fetch,
): Promise<string[] | null> {
  try {
    const response = await fetch(new URL('/api/tags', url), { signal: AbortSignal.timeout(3000) });
    const { models } = z
      .object({ models: z.array(z.object({ name: z.string() })) })
      .parse(await response.json());
    return models.map(({ name }) => name);
  } catch {
    return null;
  }
}
