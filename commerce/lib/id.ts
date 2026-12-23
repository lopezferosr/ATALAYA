import { randomBytes } from 'node:crypto';

/** Id corto, ordenable por tiempo y seguro para URLs. */
export function newId(prefix = ''): string {
  const t = Date.now().toString(36);
  const r = randomBytes(8).toString('base64url');
  return `${prefix}${t}${r}`;
}
