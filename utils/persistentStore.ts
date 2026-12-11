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

  const persist = () => {
    if (typeof window === 'undefined') return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        window.localStorage.setItem(key, JSON.stringify(state));
      } catch {
        /* cuota llena: ignoramos */
      }
    }, 150);
  };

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

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const use = () => useSyncExternalStore(subscribe, get, () => defaults);

  return { get, set, subscribe, use };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
