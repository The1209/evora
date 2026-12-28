export interface ApiFailure {
  code: string;
  fields: string[];
  /** Corps complet de la réponse, par exemple la version à jour après un conflit. */
  body: unknown;
}

export type ApiResult<T> = { isOk: true; data: T } | ({ isOk: false } & ApiFailure);

const failure = (code: string, body: unknown = null, fields: string[] = []) =>
  ({ isOk: false, code, fields, body }) as const;

/** Seul passage vers l'API. Ne lève jamais : une panne réseau donne le code `unavailable`. */
export async function callApi<T = undefined>(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`/api/${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 429) return failure('too_many_requests');
    const text = await response.text();
    const content: unknown = text ? JSON.parse(text) : undefined;
    if (response.ok) return { isOk: true, data: content as T };
    const error = content as { code?: string; fields?: string[] } | undefined;
    return failure(error?.code ?? 'unavailable', content, error?.fields);
  } catch {
    return failure('unavailable');
  }
}
