'use client';
import type { ChartSettings, ChartTemplate } from '@/types';
import { createPersistentStore } from '@/utils/persistentStore';
import { uid } from '@/utils/id';
import { layoutStore, scriptsStore, settingsStore, userScripts } from './stores';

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
    indicators: pane.indicators.map(({ scriptId, visible, params, colors, tfs, notTfs }) => ({ scriptId, visible, params: { ...params }, colors: { ...colors }, ...(tfs?.length ? { tfs: [...tfs] } : {}), ...(notTfs?.length ? { notTfs: [...notTfs] } : {}) })),
    style,
    scripts: userScripts().filter((sc) => pane.indicators.some((i) => i.scriptId === sc.id)),
    createdAt: Date.now(),
  };
  templatesStore.set((list) => [...list, t]);
  return t.id;
}

/** Aplica una plantilla al gráfico activo: sustituye sus indicadores */
export function applyTemplate(id: string) {
  const t = templatesStore.get().find((x) => x.id === id);
  if (!t) return;
  // si a este dispositivo le falta algún script de la plantilla, se recupera de la copia que lleva
  const have = new Set(userScripts().map((s) => s.id));
  const missing = (t.scripts ?? []).filter((s) => !have.has(s.id));
  if (missing.length) scriptsStore.set((l) => [...l.filter((s) => !missing.some((m) => m.id === s.id)), ...missing.map((m) => ({ ...m, updatedAt: Date.now() }))]);
  layoutStore.set((l) => ({
    ...l,
    panes: l.panes.map((p, i) => (i === l.activePane ? { ...p, indicators: t.indicators.map((x) => ({ ...structuredClone(x), id: uid('ind_') })) } : p)),
  }));
  if (t.style) settingsStore.set({ ...settingsStore.get(), ...t.style });
}

export const deleteTemplate = (id: string) => templatesStore.set((l) => l.filter((x) => x.id !== id));
