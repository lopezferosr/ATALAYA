'use client';
import { layoutStore } from './stores';
import type { IndicatorInstance, PaneState } from '@/types';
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
