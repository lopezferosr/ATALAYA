'use client';
import { createStore } from '@/utils/store';
import type { ScriptResult } from '@/types';

export interface ReplayState {
  mode: 'off' | 'select' | 'active';
  index: number;
  playing: boolean;
  speed: number; // velas por segundo
}
export const REPLAY_OFF: ReplayState = { mode: 'off', index: 0, playing: false, speed: 2 };

/** Estado de replay por id de panel */
export const replayStore = createStore<Record<string, ReplayState>>({});

export function setReplay(paneId: string, patch: Partial<ReplayState>) {
  replayStore.set((s) => ({ ...s, [paneId]: { ...(s[paneId] ?? REPLAY_OFF), ...patch } }));
}

/** Últimos resultados de ejecución por instancia de indicador */
export const indicatorResultsStore = createStore<Record<string, ScriptResult>>({});

/** Último precio por símbolo (para el simulador) */
export const lastPriceStore = createStore<Record<string, number>>({});

/** Dibujo seleccionado actualmente (global, sólo uno a la vez) */
export const selectedDrawingStore = createStore<{ symbol: string; id: string } | null>(null);

export interface FeedStatus {
  symbol: string;
  feed: 'binance' | 'twelvedata' | 'oanda' | 'capital' | 'yahoo' | 'spot' | 'synthetic';
  marketOpen: boolean;
  /** ms epoch del último tick recibido */
  lastUpdate: number;
  warning: string | null;
}
/** Estado de conexión por panel (indicador de la barra superior) */
export const feedStatusStore = createStore<Record<string, FeedStatus>>({});

/** Código y parámetros con los que se ejecutó cada instancia de indicador (para el probador de estrategias) */
export const indicatorMetaStore = createStore<Record<string, { name: string; code: string; params: Record<string, number | string | boolean> }>>({});

/** Ventanas grandes abiertas desde la barra superior */
export const modalStore = createStore<'backtest' | 'results' | 'journal' | 'live' | 'share' | 'tour' | null>(null);
