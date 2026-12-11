'use client';
import { useEffect } from 'react';
import { settingsStore } from '@/hooks/stores';

/** Las páginas de directos usan el mismo tema y colores que el gráfico del usuario */
export function useLiveTheme() {
  const s = settingsStore.use();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = s.uiTheme;
    const bg = s.bgMode === 'solid' ? s.bgColor : s.bgTopColor;
    root.style.setProperty('--bg', bg);
    root.style.setProperty('--panel', bg);
    root.style.setProperty('--border', s.scaleBorderColor);
  }, [s.uiTheme, s.bgMode, s.bgColor, s.bgTopColor, s.scaleBorderColor]);
}
