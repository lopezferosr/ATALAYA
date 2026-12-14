'use client';
import { useEffect } from 'react';
import { settingsStore } from '@/hooks/stores';
import { ATALAYA_DARK, ATALAYA_LIGHT } from '@/utils/theme';

/** Con la apariencia automática, el tema Atalaya sigue al modo claro u oscuro del sistema */
export function useAutoAppearance() {
  const auto = settingsStore.use().autoAppearance;
  useEffect(() => {
    if (!auto) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      const want = mq.matches ? ATALAYA_DARK : ATALAYA_LIGHT;
      const cur = settingsStore.get();
      if (!cur.autoAppearance) return;
      if ((Object.keys(want) as (keyof typeof want)[]).some((k) => cur[k] !== want[k])) settingsStore.set({ ...cur, ...want });
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [auto]);
}
