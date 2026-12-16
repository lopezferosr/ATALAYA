'use client';
/**
 * Sincronización con la nube (Supabase).
 *
 * - localStorage sigue siendo la fuente inmediata (la app funciona igual sin cuenta o sin red).
 * - Cada clave `atalaya:*` es una fila de `user_data` (JSON). Al guardarse una clave se marca como
 *   pendiente y a los 2 s se sube. Las pendientes sobreviven a recargas y a estar sin conexión.
 * - Se bajan los cambios de otros dispositivos al abrir, al volver a la pestaña, al recuperar
 *   la red y cada 45 s. La hora de cada fila la pone el servidor.
 * - Gana la última escritura por clave. Lo que está pendiente de subir en este dispositivo no se pisa.
 *   Excepción: las claves de MERGE (los scripts) se fusionan elemento a elemento, para que un
 *   dispositivo no borre lo que otro creó a la vez.
 * - La API key de Twelve Data nunca sale del dispositivo.
 */
import type { Session, User } from '@supabase/supabase-js';
import { supabase, cloudConfigured } from '@/lib/supabase';
import { flushPersistentKey, onPersist, reloadPersistentKey } from '@/utils/persistentStore';
import { createStore } from '@/utils/store';
import { mergeScripts, sameScripts } from '@/utils/scriptMerge';

const PREFIX = 'atalaya:';
/** claves que son de este aparato y no se suben */
const LOCAL_ONLY = new Set(['atalaya:pwa', 'atalaya:scriptState', 'atalaya:spotBasis']);
/** si alguna tiene contenido, el dispositivo «tiene datos» y al vincular se pregunta qué conservar */
const MEANINGFUL = ['atalaya:drawings', 'atalaya:scripts', 'atalaya:alerts', 'atalaya:journal', 'atalaya:templates', 'atalaya:customSymbols'];
const META_KEY = 'atalaya-cloud-meta';
const DEVICE_KEY = 'atalaya-device-id';
// campos que no salen de este dispositivo: secretos y el estado de paneles (en el móvil y el PC son distintos)
const SECRET_FIELDS: Record<string, string[]> = {
  'atalaya:settings': ['twelveDataApiKey', 'oandaToken', 'capitalKey', 'capitalLogin', 'capitalPassword'],
  'atalaya:ui': ['rightPanelOpen', 'rightTab', 'editorOpen', 'editorHeight'],
};
/** claves que se fusionan en vez de sobrescribirse */
const MERGE: Record<string, { merge: (local: unknown, remote: unknown) => unknown; same: (a: unknown, b: unknown) => boolean }> = {
  'atalaya:scripts': { merge: mergeScripts, same: sameScripts },
};
/** sube una vez la lista de scripts de cada dispositivo para recuperar los que se perdieron antes */
const MERGE_VERSION = 1;
const PUSH_DELAY = 2000;
const PULL_EVERY = 45_000;

export type SyncStatus = 'off' | 'synced' | 'pending' | 'syncing' | 'offline' | 'error';
export interface AccountState {
  ready: boolean;
  configured: boolean;
  user: { id: string; email: string } | null;
  status: SyncStatus;
  lastSync: number | null;
  error: string | null;
  /** al vincular un dispositivo con datos a una cuenta que ya tiene datos */
  conflict: { cloudKeys: number; cloudUpdated: string } | null;
  /** el usuario llegó desde el enlace de «nueva contraseña» */
  recovery: boolean;
}

export const accountStore = createStore<AccountState>({
  ready: false,
  configured: cloudConfigured,
  user: null,
  status: 'off',
  lastSync: null,
  error: null,
  conflict: null,
  recovery: false,
});
const patch = (p: Partial<AccountState>) => accountStore.set((s) => ({ ...s, ...p }));

interface Row {
  key: string;
  value: unknown;
  device: string | null;
  updated_at: string;
}
interface Meta {
  userId: string | null;
  lastPull: string | null;
  dirty: string[];
  mergeVersion?: number;
}

// ─── estado local ───────────────────────────────────────────────────
const readMeta = (): Meta => {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || 'null');
    if (m && typeof m === 'object') return { userId: m.userId ?? null, lastPull: m.lastPull ?? null, dirty: Array.isArray(m.dirty) ? m.dirty : [], mergeVersion: m.mergeVersion ?? 0 };
  } catch { /* corrupto: se rehace */ }
  return { userId: null, lastPull: null, dirty: [] };
};
let meta: Meta = { userId: null, lastPull: null, dirty: [] };
const dirty = new Set<string>();
const saveMeta = () => {
  meta.dirty = [...dirty];
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch { /* cuota */ }
};

function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).slice(0, 36);
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

const syncable = (key: string) => key.startsWith(PREFIX) && !LOCAL_ONLY.has(key);
function localKeys(): string[] {
  const out: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && syncable(k)) out.push(k);
  }
  return out;
}
function hasMeaningfulLocal(): boolean {
  return MEANINGFUL.some((k) => {
    const raw = localStorage.getItem(k);
    return raw != null && raw !== '[]' && raw !== '{}' && raw !== 'null';
  });
}

function stripSecrets(key: string, value: unknown): unknown {
  const fields = SECRET_FIELDS[key];
  if (!fields || !value || typeof value !== 'object' || Array.isArray(value)) return value;
  const copy = { ...(value as Record<string, unknown>) };
  for (const f of fields) delete copy[f];
  return copy;
}
/** al aplicar lo remoto, conserva los secretos que ya tenía este dispositivo */
function keepLocalSecrets(key: string, value: unknown): unknown {
  const fields = SECRET_FIELDS[key];
  if (!fields || !value || typeof value !== 'object' || Array.isArray(value)) return value;
  let local: Record<string, unknown> = {};
  try {
    local = JSON.parse(localStorage.getItem(key) || '{}') ?? {};
  } catch { /* nada */ }
  const out = { ...(value as Record<string, unknown>) };
  for (const f of fields) if (local[f] !== undefined) out[f] = local[f];
  return out;
}

const readLocal = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

/**
 * Aplica una fila de la nube en este dispositivo.
 * Devuelve true si lo local quedó distinto de la nube (una fusión con cosas sólo de aquí) y hay que subirlo.
 */
function applyRow(row: Row): boolean {
  if (!syncable(row.key)) return false;
  let value = keepLocalSecrets(row.key, row.value);
  const merge = MERGE[row.key];
  let differs = false;
  if (merge) {
    flushPersistentKey(row.key); // un cambio recién hecho que aún no se había guardado también cuenta
    const local = readLocal(row.key);
    if (local != null) {
      value = merge.merge(local, value);
      differs = !merge.same(value, row.value);
    }
  }
  try {
    localStorage.setItem(row.key, JSON.stringify(value));
  } catch {
    return false;
  }
  reloadPersistentKey(row.key);
  return differs;
}

// ─── red ────────────────────────────────────────────────────────────
let user: User | null = null;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushing: Promise<void> | null = null;
let pulling = false;
const versions = new Map<string, number>();

function markDirty(key: string) {
  if (!meta.userId || !syncable(key)) return;
  dirty.add(key);
  versions.set(key, (versions.get(key) ?? 0) + 1);
  saveMeta();
  if (user) {
    patch({ status: navigator.onLine ? 'pending' : 'offline' });
    schedulePush();
  }
}

function schedulePush(delay = PUSH_DELAY) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void push(), delay);
}

async function push(): Promise<void> {
  if (pushing) return pushing;
  const sb = supabase();
  if (!sb || !user || dirty.size === 0) return;
  if (!navigator.onLine) return patch({ status: 'offline' });
  const uid = user.id;
  pushing = (async () => {
    const keys = [...dirty];
    const sent = new Map(keys.map((k) => [k, versions.get(k) ?? 0]));
    patch({ status: 'syncing' });
    // las claves que se fusionan se combinan antes con lo que haya en la nube, para no pisar a otro dispositivo
    const mergeKeys = keys.filter((k) => MERGE[k]);
    if (mergeKeys.length) {
      const { data, error } = await sb.from('user_data').select('key,value,device,updated_at').in('key', mergeKeys);
      if (error) {
        patch({ status: 'error', error: humanError(error.message) });
        schedulePush(15_000);
        return;
      }
      for (const row of (data ?? []) as Row[]) applyRow(row);
    }
    const rows: { user_id: string; key: string; value: unknown; device: string }[] = [];
    for (const key of keys) {
      const raw = localStorage.getItem(key);
      if (raw == null) continue;
      try {
        rows.push({ user_id: uid, key, value: stripSecrets(key, JSON.parse(raw)), device: deviceId() });
      } catch { /* JSON roto: no se sube */ }
    }
    const { error } = rows.length ? await sb.from('user_data').upsert(rows, { onConflict: 'user_id,key' }) : { error: null };
    if (error) {
      patch({ status: 'error', error: humanError(error.message) });
      schedulePush(15_000);
      return;
    }
    // sólo se limpian las que no cambiaron mientras se subían
    for (const k of keys) if ((versions.get(k) ?? 0) === sent.get(k)) dirty.delete(k);
    saveMeta();
    patch({ status: dirty.size ? 'pending' : 'synced', lastSync: Date.now(), error: null });
    if (dirty.size) schedulePush();
  })().finally(() => {
    pushing = null;
  });
  return pushing;
}

async function fetchRows(since: string | null): Promise<Row[] | null> {
  const sb = supabase();
  if (!sb) return null;
  const out: Row[] = [];
  let from = since;
  // páginas de 500 por si alguien tiene muchísimas claves
  for (let page = 0; page < 20; page++) {
    let q = sb.from('user_data').select('key,value,device,updated_at').order('updated_at', { ascending: true }).limit(500);
    if (from) q = q.gt('updated_at', from);
    const { data, error } = await q;
    if (error) {
      patch({ status: 'error', error: humanError(error.message) });
      return null;
    }
    const rows = (data ?? []) as Row[];
    out.push(...rows);
    if (rows.length < 500) break;
    from = rows[rows.length - 1].updated_at;
  }
  return out;
}

async function pull() {
  if (!user || pulling || accountStore.get().conflict) return;
  if (!navigator.onLine) return patch({ status: 'offline' });
  pulling = true;
  try {
    const rows = await fetchRows(meta.lastPull);
    if (!rows) return;
    const me = deviceId();
    let toPush = false;
    for (const row of rows) {
      // lo pendiente de aquí no se pisa; lo que se fusiona sí se combina (y se vuelve a subir si hace falta)
      if (row.device !== me && (MERGE[row.key] || !dirty.has(row.key)) && applyRow(row)) {
        dirty.add(row.key);
        versions.set(row.key, (versions.get(row.key) ?? 0) + 1);
        toPush = true;
      }
      meta.lastPull = row.updated_at;
    }
    saveMeta();
    if (toPush) schedulePush(500);
    patch({ status: dirty.size ? 'pending' : 'synced', lastSync: Date.now(), error: null });
  } finally {
    pulling = false;
  }
}

/**
 * Marca claves escritas directamente en localStorage (p. ej. al importar una copia) para
 * subirlas a la nube. Quedan pendientes aunque la página se recargue justo después.
 */
export function queueCloudUpload(keys: string[]) {
  if (typeof window === 'undefined') return;
  const m = started ? meta : readMeta();
  if (!m.userId) return; // sin cuenta vinculada en este dispositivo no hay nada que subir
  for (const k of keys) if (syncable(k)) dirty.add(k);
  for (const k of m.dirty) dirty.add(k);
  meta = m;
  saveMeta();
  if (user) schedulePush(500);
}

/** Sube lo pendiente y baja lo nuevo */
export async function syncNow() {
  await push();
  await pull();
}

// ─── vincular cuenta y dispositivo ─────────────────────────────────
let cloudRows: Row[] | null = null;

async function link(u: User) {
  if (meta.userId === u.id) {
    for (const k of meta.dirty) dirty.add(k);
    await syncNow();
    return;
  }
  // primera vez de esta cuenta en este dispositivo
  patch({ status: 'syncing' });
  const rows = await fetchRows(null);
  if (!rows) return;
  if (rows.length === 0) {
    adopt(u.id, null, localKeys());
    await push();
    return;
  }
  if (!hasMeaningfulLocal()) {
    const extra = rows.filter(applyRow).map((r) => r.key);
    adopt(u.id, rows[rows.length - 1].updated_at, extra);
    if (extra.length) await push();
    patch({ status: dirty.size ? 'pending' : 'synced', lastSync: Date.now() });
    return;
  }
  cloudRows = rows;
  patch({ conflict: { cloudKeys: rows.length, cloudUpdated: rows[rows.length - 1].updated_at }, status: 'pending' });
}

function adopt(userId: string, lastPull: string | null, pending: string[]) {
  meta = { userId, lastPull, dirty: [], mergeVersion: MERGE_VERSION };
  dirty.clear();
  pending.forEach((k) => dirty.add(k));
  saveMeta();
}

/** Respuesta al «¿qué datos conservo?» de la primera vinculación */
export async function resolveConflict(choice: 'cloud' | 'device') {
  const rows = cloudRows ?? [];
  if (!user) return;
  const last = rows.length ? rows[rows.length - 1].updated_at : null;
  if (choice === 'cloud') {
    // lo que está en los dos sitios se queda con la versión de la nube;
    // lo que sólo tiene este dispositivo se conserva y se sube
    const inCloud = new Set(rows.map((r) => r.key));
    const merged = rows.filter(applyRow).map((r) => r.key); // los scripts de aquí se suman a los de la nube
    adopt(user.id, last, [...localKeys().filter((k) => !inCloud.has(k)), ...merged]);
  } else {
    const local = new Set(localKeys());
    rows.filter((r) => !local.has(r.key)).forEach(applyRow); // lo que sólo está en la nube también se trae
    adopt(user.id, last, [...local]); // al subir, los scripts se fusionan con los de la nube
  }
  cloudRows = null;
  patch({ conflict: null });
  await syncNow();
}

// ─── arranque ───────────────────────────────────────────────────────
let started = false;

function setUser(next: User | null) {
  const prev = user?.id ?? null;
  user = next;
  patch({ user: next ? { id: next.id, email: next.email ?? '' } : null, status: next ? accountStore.get().status : 'off' });
  if (next && next.id !== prev) void link(next);
  if (!next) {
    cloudRows = null;
    patch({ conflict: null, lastSync: null, error: null });
  }
}

export function startCloudSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const sb = supabase();
  if (!sb) {
    patch({ ready: true });
    return;
  }
  meta = readMeta();
  meta.dirty.forEach((k) => dirty.add(k));
  // una vez por dispositivo: subir sus scripts para recuperar en la nube los que otro dispositivo pisó
  if (meta.userId && (meta.mergeVersion ?? 0) < MERGE_VERSION) {
    Object.keys(MERGE).forEach((k) => localStorage.getItem(k) != null && dirty.add(k));
    meta.mergeVersion = MERGE_VERSION;
    saveMeta();
  }

  onPersist(markDirty);
  sb.auth.getSession().then(({ data }) => {
    setUser(data.session?.user ?? null);
    patch({ ready: true });
  });
  sb.auth.onAuthStateChange((event, session: Session | null) => {
    if (event === 'PASSWORD_RECOVERY') patch({ recovery: true });
    // se difiere: supabase-js pide no llamar a su API dentro de este callback
    setTimeout(() => setUser(session?.user ?? null), 0);
  });

  const onVisible = () => document.visibilityState === 'visible' && void syncNow();
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', () => void syncNow());
  window.addEventListener('offline', () => user && patch({ status: 'offline' }));
  // al cerrar o pasar a segundo plano, intenta subir lo pendiente
  window.addEventListener('pagehide', () => void push());
  setInterval(() => {
    if (user && document.visibilityState === 'visible') void syncNow();
  }, PULL_EVERY);
}

// ─── cuenta ─────────────────────────────────────────────────────────
const MESSAGES: [RegExp, string][] = [
  [/invalid login credentials/i, 'Email o contraseña incorrectos.'],
  [/email not confirmed/i, 'Confirma tu email con el enlace que te enviamos y vuelve a entrar.'],
  [/user already registered|already been registered/i, 'Ya existe una cuenta con ese email. Entra con tu contraseña.'],
  [/password should be at least|weak password/i, 'La contraseña es demasiado corta o débil (mínimo 8 caracteres).'],
  [/rate limit|too many/i, 'Demasiados intentos. Espera un minuto y vuelve a probar.'],
  [/unable to validate email|invalid email/i, 'El email no es válido.'],
  [/failed to fetch|network/i, 'No hay conexión con el servidor.'],
  [/relation .*user_data.* does not exist|could not find the table/i, 'Falta crear la tabla en Supabase (paso 2 de docs/cuenta-y-nube.md).'],
  [/jwt|token/i, 'La sesión ha caducado. Vuelve a entrar.'],
];
export function humanError(msg: string): string {
  for (const [re, es] of MESSAGES) if (re.test(msg)) return es;
  return msg;
}

const redirect = () => `${window.location.origin}/app`;

export async function signIn(email: string, password: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return 'El inicio de sesión no está configurado.';
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  return error ? humanError(error.message) : null;
}

/** Devuelve null si entra directamente, 'confirm' si hay que confirmar el email, o un error */
export async function signUp(email: string, password: string): Promise<string | 'confirm' | null> {
  const sb = supabase();
  if (!sb) return 'El inicio de sesión no está configurado.';
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirect() } });
  if (error) return humanError(error.message);
  return data.session ? null : 'confirm';
}

export async function signInWithGoogle(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return 'El inicio de sesión no está configurado.';
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirect() } });
  return error ? humanError(error.message) : null;
}

export async function sendPasswordReset(email: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return 'El inicio de sesión no está configurado.';
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect() });
  return error ? humanError(error.message) : null;
}

export async function updatePassword(password: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return 'El inicio de sesión no está configurado.';
  const { error } = await sb.auth.updateUser({ password });
  if (!error) patch({ recovery: false });
  return error ? humanError(error.message) : null;
}

/** Sube lo pendiente y cierra la sesión. Los datos se quedan en este dispositivo. */
export async function signOut() {
  const sb = supabase();
  if (!sb) return;
  await push().catch(() => undefined);
  await sb.auth.signOut();
}
