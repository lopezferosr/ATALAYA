'use client';
import { useSyncExternalStore } from 'react';

/** Store en memoria (no persistido) */
export function createStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  const get = () => state;
  const set = (next: T | ((p: T) => T)) => {
    state = typeof next === 'function' ? (next as (p: T) => T)(state) : next;
    listeners.forEach((l) => l());
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  };
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const use = () => useSyncExternalStore(subscribe, get, get);
  return { get, set, subscribe, use };
}
