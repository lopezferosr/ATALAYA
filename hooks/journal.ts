'use client';
import type { JournalEntry, SimTrade } from '@/types';
import { createPersistentStore } from '@/utils/persistentStore';
import { captureChart } from '@/utils/chartRegistry';
import { putShot, deleteShot } from '@/utils/imageStore';
import { uid } from '@/utils/id';
import { layoutStore } from './stores';

export const journalStore = createPersistentStore<JournalEntry[]>('atalaya:journal', [], (s, d) => (Array.isArray(s) ? (s as JournalEntry[]) : d));

/** Panel del gráfico que muestra un símbolo (el activo si coincide) */
function paneFor(symbol: string) {
  const l = layoutStore.get();
  const active = l.panes[l.activePane];
  if (active.symbol === symbol) return active;
  return l.panes.find((p) => p.symbol === symbol) ?? null;
}

async function attachShot(entryId: string, symbol: string) {
  const pane = paneFor(symbol);
  if (!pane) return;
  const shot = captureChart(pane.id);
  if (!shot) return;
  try {
    await putShot(entryId, shot);
    journalStore.set((l) => l.map((e) => (e.id === entryId ? { ...e, hasShot: true } : e)));
  } catch {
    /* IndexedDB no disponible: la entrada queda sin captura */
  }
}

/** Crea (o completa) la entrada del diario de una operación del simulador */
export function journalFromTrade(t: SimTrade) {
  const risk = Math.abs(t.entry - t.stop) * t.size;
  const r = t.pnl !== undefined && risk > 0 ? t.pnl / risk : undefined;
  const existing = journalStore.get().find((e) => e.tradeId === t.id);
  const pane = paneFor(t.symbol);
  if (existing) {
    journalStore.set((l) => l.map((e) => (e.id === existing.id ? { ...e, exit: t.exitPrice, pnl: t.pnl, r, closedAt: t.closedAt } : e)));
    return existing.id;
  }
  const entry: JournalEntry = {
    id: uid('j_'),
    symbol: t.symbol,
    timeframe: pane?.timeframe,
    side: t.side,
    entry: t.entry,
    exit: t.exitPrice,
    stop: t.stop,
    target: t.target,
    size: t.size,
    pnl: t.pnl,
    r,
    openedAt: t.openedAt,
    closedAt: t.closedAt,
    source: 'simulator',
    tradeId: t.id,
    setup: '',
    notes: '',
    tags: [],
  };
  journalStore.set((l) => [entry, ...l]);
  void attachShot(entry.id, t.symbol);
  return entry.id;
}

/** Entrada manual con captura del gráfico activo */
export function addManualEntry(partial: Partial<JournalEntry> & Pick<JournalEntry, 'symbol' | 'side' | 'entry'>) {
  const l = layoutStore.get();
  const entry: JournalEntry = {
    id: uid('j_'),
    timeframe: l.panes[l.activePane].timeframe,
    openedAt: Date.now(),
    source: 'manual',
    setup: '',
    notes: '',
    tags: [],
    ...partial,
  };
  journalStore.set((list) => [entry, ...list]);
  void attachShot(entry.id, entry.symbol);
  return entry.id;
}

export function updateEntry(id: string, patch: Partial<JournalEntry>) {
  journalStore.set((l) => l.map((e) => (e.id === id ? { ...e, ...patch } : e)));
}

export function deleteEntry(id: string) {
  journalStore.set((l) => l.filter((e) => e.id !== id));
  void deleteShot(id);
}

export interface JournalStats {
  closed: number;
  wins: number;
  winRate: number;
  pnl: number;
  avgR: number | null;
  profitFactor: number;
  bestStreak: number;
  worstStreak: number;
  expectancy: number;
}

export function journalStats(entries: JournalEntry[]): JournalStats {
  const closed = entries.filter((e) => e.pnl !== undefined).sort((a, b) => (a.closedAt ?? a.openedAt) - (b.closedAt ?? b.openedAt));
  const wins = closed.filter((e) => (e.pnl ?? 0) > 0);
  const gw = wins.reduce((a, e) => a + (e.pnl ?? 0), 0);
  const gl = -closed.filter((e) => (e.pnl ?? 0) <= 0).reduce((a, e) => a + (e.pnl ?? 0), 0);
  const rs = closed.map((e) => e.r).filter((r): r is number => r !== undefined);
  let best = 0, worst = 0, cur = 0;
  for (const e of closed) {
    const w = (e.pnl ?? 0) > 0;
    cur = w ? (cur > 0 ? cur + 1 : 1) : cur < 0 ? cur - 1 : -1;
    best = Math.max(best, cur);
    worst = Math.min(worst, cur);
  }
  const pnl = gw - gl;
  return {
    closed: closed.length,
    wins: wins.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    pnl,
    avgR: rs.length ? rs.reduce((a, r) => a + r, 0) / rs.length : null,
    profitFactor: gl > 0 ? gw / gl : gw > 0 ? Infinity : 0,
    bestStreak: best,
    worstStreak: -worst,
    expectancy: closed.length ? pnl / closed.length : 0,
  };
}
