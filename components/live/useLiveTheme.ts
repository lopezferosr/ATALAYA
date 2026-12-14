'use client';
import { useEffect } from 'react';
import { settingsStore } from '@/hooks/stores';
import { applyThemeVars } from '@/utils/theme';
import { useAutoAppearance } from '@/hooks/useAutoAppearance';

/** Las páginas de directos usan el mismo tema y colores que el gráfico del usuario */
export function useLiveTheme() {
  const s = settingsStore.use();
  useEffect(() => applyThemeVars(s), [s]);
  useAutoAppearance();
}
