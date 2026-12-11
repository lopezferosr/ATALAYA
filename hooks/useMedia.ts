'use client';
import { useSyncExternalStore } from 'react';

/** Móvil en vertical (las clases `phone:` de Tailwind) */
export const PHONE_QUERY = '(max-width: 639px)';
/** Cualquier móvil, también en horizontal (las clases `compact:`) */
export const COMPACT_QUERY = '(max-width: 639px), (max-height: 500px)';

export function matches(query: string): boolean {
  return typeof window !== 'undefined' && window.matchMedia(query).matches;
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const usePhone = () => useMedia(PHONE_QUERY);
export const useCompact = () => useMedia(COMPACT_QUERY);
