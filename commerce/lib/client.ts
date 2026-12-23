'use client';

export class ApiError extends Error {
  constructor(message: string, public status: number, public data: Record<string, unknown>) {
    super(message);
  }
}

/** fetch JSON con mensajes de error en español. */
export async function api<T = unknown>(url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: init.body ? { 'content-type': 'application/json' } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const issues = Array.isArray(data.issues) ? ` (${(data.issues as string[]).join('; ')})` : '';
    const blockers = Array.isArray(data.blockers) ? `: ${(data.blockers as string[]).join('; ')}` : '';
    throw new ApiError(`${(data.error as string) ?? `Error ${res.status}`}${blockers}${issues}`, res.status, data);
  }
  return data as T;
}

export { money, pct, dateTime } from './format';
