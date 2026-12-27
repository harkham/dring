import { parseLanguage } from './language';
import { wordsIn } from './words';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export async function api<T = { ok: true }>(
  path: string,
  body?: object,
  method: Method = 'POST',
): Promise<T> {
  const form = body instanceof FormData;
  const sends = method === 'POST' || method === 'PATCH' || method === 'PUT';
  const w = wordsIn(parseLanguage(document.documentElement.lang)).errors;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: form ? undefined : { 'content-type': 'application/json' },
      body: form ? body : sends ? JSON.stringify(body ?? {}) : undefined,
      cache: 'no-store',
      keepalive: method === 'PATCH',
    });
  } catch {
    throw new Error(w.noAnswer);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? w.unknown);
  return json;
}
