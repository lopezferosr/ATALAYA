'use client';
import { useSyncExternalStore } from 'react';

/**
 * Pequeño store global persistido en localStorage.
 * Usa useSyncExternalStore para que cualquier componente se suscriba.
 */
export interface PersistentStore<T> {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  subscribe: (fn: () => void) => () => void;
  use: () => T;
}

/* ─── Enganches para la sincronización en la nube ─────────────────────
 * Cada guardado avisa con la clave escrita, y la nube puede pedir a un
 * store que vuelva a leer su clave cuando llegan datos de otro dispositivo. */
type PersistListener = (key: string) => void;
const persistListeners = new Set<PersistListener>();
const reloaders = new Map<string, () => void>();
const flushers = new Map<string, () => void>();

/** Avisa cada vez que una clave se guarda en localStorage */
export function onPersist(fn: PersistListener): () => void {
  persistListeners.add(fn);
  return () => {
    persistListeners.delete(fn);
  };
}

/** Relee la clave desde localStorage (si su store ya existe) y avisa a los componentes */
export function reloadPersistentKey(key: string) {
  reloaders.get(key)?.();
}

/** Escribe ya en localStorage un guardado pendiente de esa clave (antes de fusionarla con la nube) */
export function flushPersistentKey(key: string) {
  flushers.get(key)?.();
}

export function createPersistentStore<T>(
  key: string,
  defaults: T,
  migrate?: (stored: unknown, defaults: T) => T,
): PersistentStore<T> {
  let state: T = defaults;
  let loaded = false;
  const listeners = new Set<() => void>();
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  const load = () => {
    if (loaded || typeof window === 'undefined') return;
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        state = migrate
          ? migrate(parsed, defaults)
          : (isPlainObject(defaults) && isPlainObject(parsed)
              ? ({ ...defaults, ...parsed } as T)
              : (parsed as T));
      }
    } catch {
      state = defaults;
    }
  };

  const write = () => {
    saveTimer = null;
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
      persistListeners.forEach((l) => l(key));
    } catch {
      /* cuota llena: ignoramos */
    }
  };
  const persist = () => {
    if (typeof window === 'undefined') return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(write, 150);
  };
  flushers.set(key, () => {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    write();
  });

  const get = () => {
    load();
    return state;
  };

  const set = (next: T | ((prev: T) => T)) => {
    load();
    state = typeof next === 'function' ? (next as (p: T) => T)(state) : next;
    persist();
    listeners.forEach((l) => l());
  };

  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  };

   
  const use = () => useSyncExternalStore(subscribe, get, () => defaults);

  reloaders.set(key, () => {
    if (typeof window === 'undefined') return;
    loaded = false;
    state = defaults;
    if (saveTimer) clearTimeout(saveTimer); // lo remoto manda sobre un guardado pendiente
    saveTimer = null;
    load();
    listeners.forEach((l) => l());
  });

  return { get, set, subscribe, use };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
