'use client';
import type { ChartSettings, ChartTemplate } from '@/types';
import { createPersistentStore } from '@/utils/persistentStore';
import { uid } from '@/utils/id';
import { layoutStore, settingsStore } from './stores';

export const templatesStore = createPersistentStore<ChartTemplate[]>('atalaya:templates', [], (s, d) => (Array.isArray(s) ? (s as ChartTemplate[]) : d));

const STYLE_KEYS: (keyof ChartSettings)[] = [
  'chartType', 'upColor', 'downColor', 'wickUpColor', 'wickDownColor', 'borderUpColor', 'borderDownColor', 'lineColor',
];

/** Guarda los indicadores del gráfico activo (y opcionalmente el estilo de velas) */
export function saveTemplate(name: string, withStyle: boolean) {
  const l = layoutStore.get();
  const pane = l.panes[l.activePane];
  const s = settingsStore.get();
  const style = withStyle ? Object.fromEntries(STYLE_KEYS.map((k) => [k, s[k]])) as Partial<ChartSettings> : undefined;
  const t: ChartTemplate = {
    id: uid('tpl_'),
    name: name.trim() || 'Plantilla',
    indicators: pane.indicators.map(({ scriptId, visible, params, colors }) => ({ scriptId, visible, params: { ...params }, colors: { ...colors } })),
    style,
    createdAt: Date.now(),
  };
  templatesStore.set((list) => [...list, t]);
  return t.id;
}

/** Aplica una plantilla al gráfico activo: sustituye sus indicadores */
export function applyTemplate(id: string) {
  const t = templatesStore.get().find((x) => x.id === id);
  if (!t) return;
  layoutStore.set((l) => ({
    ...l,
    panes: l.panes.map((p, i) => (i === l.activePane ? { ...p, indicators: t.indicators.map((x) => ({ ...structuredClone(x), id: uid('ind_') })) } : p)),
  }));
  if (t.style) settingsStore.set({ ...settingsStore.get(), ...t.style });
}

export const deleteTemplate = (id: string) => templatesStore.set((l) => l.filter((x) => x.id !== id));
