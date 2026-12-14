import type { UserScript } from '@/types';

/**
 * Fusión de la lista de scripts entre dispositivos.
 *
 * Antes la clave `atalaya:scripts` se sincronizaba entera («gana la última escritura»):
 * si el PC guardaba su lista mientras el móvil había creado un script, la lista del PC
 * pisaba la del móvil y en el gráfico sincronizado aparecía «Script eliminado».
 *
 * Ahora se fusiona script a script por id: gana la versión más reciente de cada uno.
 * Borrar un script deja una «lápida» (deletedAt, sin código) para que el borrado también
 * viaje y el script no resucite desde otro dispositivo.
 */

const TOMBSTONE_TTL = 180 * 24 * 3600 * 1000;

const stamp = (s: UserScript) => Math.max(s.updatedAt ?? 0, s.deletedAt ?? 0);

const isScript = (s: unknown): s is UserScript =>
  !!s && typeof s === 'object' && typeof (s as UserScript).id === 'string' && typeof (s as UserScript).code === 'string';

export function asScriptList(v: unknown): UserScript[] {
  return Array.isArray(v) ? v.filter(isScript) : [];
}

/** Une dos listas de scripts. Conserva el orden de `local` y añade al final lo que sólo trae `remote`. */
export function mergeScripts(localV: unknown, remoteV: unknown, now = Date.now()): UserScript[] {
  const local = asScriptList(localV);
  const remote = asScriptList(remoteV);
  const byId = new Map<string, UserScript>();
  const order: string[] = [];
  for (const s of [...local, ...remote]) {
    const prev = byId.get(s.id);
    if (!prev) {
      byId.set(s.id, s);
      order.push(s.id);
    } else if (stamp(s) > stamp(prev)) {
      byId.set(s.id, s);
    }
  }
  return order
    .map((id) => byId.get(id)!)
    .filter((s) => !s.deletedAt || now - s.deletedAt < TOMBSTONE_TTL);
}

/** Scripts visibles (sin las lápidas de los borrados) */
export const liveScripts = (list: UserScript[]) => list.filter((s) => !s.deletedAt);

/** Marca un script como borrado (lápida) */
export const tombstone = (s: UserScript): UserScript => ({ id: s.id, name: s.name, code: '', updatedAt: s.updatedAt, deletedAt: Date.now() });

/** Misma lista sin importar el orden (cada dispositivo conserva el suyo) */
export function sameScripts(a: unknown, b: unknown): boolean {
  const key = (v: unknown) => JSON.stringify([...asScriptList(v)].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)));
  return key(a) === key(b);
}
