'use client';
import { layoutStore } from './stores';
import type { IndicatorInstance, PaneState, Timeframe } from '@/types';
import { uid } from '@/utils/id';

export function updatePane(index: number, patch: Partial<PaneState>) {
  layoutStore.set((l) => {
    const panes = l.panes.map((p, i) => (i === index ? { ...p, ...patch } : p));
    // Sincronizar símbolo entre paneles
    if (patch.symbol && l.syncSymbol) {
      return { ...l, panes: panes.map((p) => ({ ...p, symbol: patch.symbol! })) };
    }
    return { ...l, panes };
  });
}

export function setActiveSymbol(symbol: string) {
  updatePane(layoutStore.get().activePane, { symbol });
}

/** ¿El indicador se muestra en esta temporalidad? (sin lista = en todas) */
export function shownOnTf(inst: IndicatorInstance, tf: Timeframe): boolean {
  if (inst.notTfs?.includes(tf)) return false;
  return !inst.tfs || inst.tfs.length === 0 || inst.tfs.includes(tf);
}

export function addIndicator(paneIndex: number, scriptId: string) {
  const inst: IndicatorInstance = { id: uid('ind_'), scriptId, visible: true, params: {}, colors: {} };
  layoutStore.set((l) => ({
    ...l,
    panes: l.panes.map((p, i) => (i === paneIndex ? { ...p, indicators: [...p.indicators, inst] } : p)),
  }));
  return inst.id;
}

export function updateIndicator(paneIndex: number, id: string, patch: Partial<IndicatorInstance>) {
  layoutStore.set((l) => ({
    ...l,
    panes: l.panes.map((p, i) =>
      i === paneIndex ? { ...p, indicators: p.indicators.map((x) => (x.id === id ? { ...x, ...patch } : x)) } : p,
    ),
  }));
}

export function removeIndicator(paneIndex: number, id: string) {
  layoutStore.set((l) => ({
    ...l,
    panes: l.panes.map((p, i) => (i === paneIndex ? { ...p, indicators: p.indicators.filter((x) => x.id !== id) } : p)),
  }));
}

/** Quita de todos los paneles las instancias de un script borrado */
export function removeScriptEverywhere(scriptId: string) {
  layoutStore.set((l) => ({
    ...l,
    panes: l.panes.map((p) => ({ ...p, indicators: p.indicators.filter((x) => x.scriptId !== scriptId) })),
  }));
}
