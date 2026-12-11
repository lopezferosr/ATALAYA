'use client';
import { createStore } from '@/utils/store';
import { createPersistentStore } from '@/utils/persistentStore';
import { uid } from '@/utils/id';
import type { Candle, JournalEntry } from '@/types';
import { journalStore } from './journal';
import { captureChart } from '@/utils/chartRegistry';
import { putShot } from '@/utils/imageStore';

/**
 * Práctica en el replay: operar a mano sobre velas históricas (como el «Bar Replay» de TradingView).
 * Las órdenes se abren al cierre de la última vela visible y el SL/TP se comprueban con el máximo y
 * el mínimo de cada vela nueva que se descubre. Si en la misma vela se tocan los dos, cuenta el SL.
 */

export interface PracticeSettings {
  capital: number;
  /** % del saldo que se arriesga en cada operación */
  riskPct: number;
  /** distancia del SL en múltiplos del ATR(14) */
  slAtr: number;
  /** objetivo en múltiplos del riesgo (R) */
  rr: number;
  /** guardar cada operación cerrada en el diario */
  toJournal: boolean;
}

export const practiceSettingsStore = createPersistentStore<PracticeSettings>(
  'atalaya:replayPractice',
  { capital: 10000, riskPct: 1, slAtr: 1.5, rr: 2, toJournal: false },
  (s, d) => ({ ...d, ...(s as Partial<PracticeSettings>) }),
);

export interface PracticeTrade {
  id: string;
  side: 'long' | 'short';
  entryIndex: number;
  entryTime: number;
  entry: number;
  stop: number;
  /** SL con el que se abrió (para medir el resultado en R) */
  initialStop: number;
  target: number;
  size: number;
  risk: number;
  status: 'open' | 'closed';
  exitIndex?: number;
  exitTime?: number;
  exitPrice?: number;
  pnl?: number;
  r?: number;
  reason?: 'sl' | 'tp' | 'be' | 'manual';
}

export interface PracticeSession {
  symbol: string;
  timeframe: string;
  trades: PracticeTrade[];
  /** última vela ya revisada para SL/TP */
  evaluated: number;
}

/** Sesión de práctica por panel (no se guarda: es del replay en curso) */
export const practiceStore = createStore<Record<string, PracticeSession>>({});

const EMPTY: PracticeTrade[] = [];
export const sessionTrades = (paneId: string) => practiceStore.get()[paneId]?.trades ?? EMPTY;

function setSession(paneId: string, fn: (s: PracticeSession) => PracticeSession) {
  practiceStore.set((all) => {
    const cur = all[paneId];
    if (!cur) return all;
    return { ...all, [paneId]: fn(cur) };
  });
}

/** Crea (o reinicia si cambió el símbolo o la temporalidad) la sesión del panel */
export function ensureSession(paneId: string, symbol: string, timeframe: string, index: number) {
  const cur = practiceStore.get()[paneId];
  if (cur && cur.symbol === symbol && cur.timeframe === timeframe) return;
  practiceStore.set((all) => ({ ...all, [paneId]: { symbol, timeframe, trades: [], evaluated: index } }));
}

export function resetSession(paneId: string, index: number) {
  setSession(paneId, (s) => ({ ...s, trades: [], evaluated: index }));
}

/** ATR(14) simple hasta la vela i incluida */
export function atrAt(candles: Candle[], i: number, len = 14): number {
  let sum = 0;
  let k = 0;
  for (let j = Math.max(1, i - len + 1); j <= i; j++) {
    const c = candles[j];
    const pc = candles[j - 1].close;
    sum += Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    k++;
  }
  if (k === 0 && candles[i]) return candles[i].high - candles[i].low;
  return k ? sum / k : 0;
}

export function balanceOf(trades: PracticeTrade[], capital: number) {
  return capital + trades.reduce((a, t) => a + (t.status === 'closed' ? t.pnl ?? 0 : 0), 0);
}

export const openPnl = (t: PracticeTrade, price: number) => (t.side === 'long' ? price - t.entry : t.entry - price) * t.size;

/** Abre una operación al cierre de la vela `index` con el SL/TP por defecto */
export function openPracticeTrade(paneId: string, side: 'long' | 'short', candles: Candle[], index: number): string | null {
  const c = candles[index];
  const sess = practiceStore.get()[paneId];
  if (!c || !sess) return 'Sin datos';
  const s = practiceSettingsStore.get();
  const atr = atrAt(candles, index);
  const dist = atr * s.slAtr;
  if (!(dist > 0)) return 'No se pudo calcular el SL (ATR = 0)';
  const dir = side === 'long' ? 1 : -1;
  const entry = c.close;
  const stop = entry - dir * dist;
  const target = entry + dir * dist * s.rr;
  const bal = balanceOf(sess.trades, s.capital);
  const risk = (Math.max(0, bal) * s.riskPct) / 100;
  if (!(risk > 0)) return 'Saldo agotado: reinicia la sesión';
  const size = risk / dist;
  const t: PracticeTrade = {
    id: uid('rp_'), side, entryIndex: index, entryTime: c.time, entry, stop, initialStop: stop, target, size, risk, status: 'open',
  };
  setSession(paneId, (x) => ({ ...x, trades: [...x.trades, t], evaluated: Math.max(x.evaluated, index) }));
  return null;
}

function closeObj(t: PracticeTrade, i: number, time: number, price: number, reason: PracticeTrade['reason']): PracticeTrade {
  const pnl = openPnl(t, price);
  const initRisk = Math.abs(t.entry - t.initialStop) * t.size;
  return { ...t, status: 'closed', exitIndex: i, exitTime: time, exitPrice: price, pnl, r: initRisk > 0 ? pnl / initRisk : 0, reason };
}

export function closePracticeTrade(paneId: string, id: string, candles: Candle[], index: number) {
  const c = candles[index];
  if (!c) return;
  let closed = null as PracticeTrade | null;
  setSession(paneId, (s) => ({
    ...s,
    trades: s.trades.map((t) => {
      if (t.id !== id || t.status !== 'open') return t;
      closed = closeObj(t, index, c.time, c.close, 'manual');
      return closed;
    }),
  }));
  if (closed) afterClose(paneId, [closed]);
}

/** Cambia el SL o el TP de una operación abierta (comprueba que quede del lado correcto) */
export function updatePracticeLevels(paneId: string, id: string, patch: { stop?: number; target?: number }, price: number): string | null {
  const t = sessionTrades(paneId).find((x) => x.id === id);
  if (!t || t.status !== 'open') return null;
  const long = t.side === 'long';
  if (patch.stop !== undefined && !(long ? patch.stop < price : patch.stop > price)) return `El SL debe quedar ${long ? 'por debajo' : 'por encima'} del precio`;
  if (patch.target !== undefined && !(long ? patch.target > price : patch.target < price)) return `El TP debe quedar ${long ? 'por encima' : 'por debajo'} del precio`;
  setSession(paneId, (s) => ({ ...s, trades: s.trades.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  return null;
}

export function deletePracticeTrade(paneId: string, id: string) {
  setSession(paneId, (s) => ({ ...s, trades: s.trades.filter((x) => x.id !== id) }));
}

/**
 * Sincroniza la sesión con la vela actual del replay:
 *  - hacia delante, revisa SL/TP vela a vela;
 *  - hacia atrás (rebobinar), deshace lo que ocurrió después de esa vela.
 */
export function syncPractice(paneId: string, candles: Candle[], index: number) {
  const sess = practiceStore.get()[paneId];
  if (!sess || index === sess.evaluated) return;
  if (index < sess.evaluated) {
    setSession(paneId, (s) => ({
      ...s,
      evaluated: index,
      trades: s.trades
        .filter((t) => t.entryIndex <= index)
        .map((t) => (t.status === 'closed' && (t.exitIndex ?? 0) > index
          ? { ...t, status: 'open' as const, exitIndex: undefined, exitTime: undefined, exitPrice: undefined, pnl: undefined, r: undefined, reason: undefined }
          : t)),
    }));
    return;
  }
  const justClosed: PracticeTrade[] = [];
  const trades = sess.trades.map((t0) => {
    let t = t0;
    if (t.status !== 'open') return t;
    for (let i = Math.max(sess.evaluated, t.entryIndex) + 1; i <= index && i < candles.length; i++) {
      const c = candles[i];
      const long = t.side === 'long';
      const hitStop = long ? c.low <= t.stop : c.high >= t.stop;
      const hitTake = long ? c.high >= t.target : c.low <= t.target;
      if (hitStop) {
        // si la vela abre ya más allá del SL (hueco), sale a la apertura
        const px = long ? Math.min(c.open, t.stop) : Math.max(c.open, t.stop);
        const be = Math.abs(t.stop - t.entry) < 1e-9 || (long ? t.stop > t.entry : t.stop < t.entry);
        t = closeObj(t, i, c.time, px, be ? 'be' : 'sl');
        break;
      }
      if (hitTake) {
        t = closeObj(t, i, c.time, long ? Math.max(c.open, t.target) : Math.min(c.open, t.target), 'tp');
        break;
      }
    }
    if (t !== t0) justClosed.push(t);
    return t;
  });
  setSession(paneId, (s) => ({ ...s, trades, evaluated: index }));
  if (justClosed.length) afterClose(paneId, justClosed);
}

function afterClose(paneId: string, closed: PracticeTrade[]) {
  const s = practiceSettingsStore.get();
  if (!s.toJournal) return;
  const sess = practiceStore.get()[paneId];
  if (!sess) return;
  for (const t of closed) {
    const entry: JournalEntry = {
      id: uid('j_'),
      symbol: sess.symbol,
      timeframe: sess.timeframe,
      side: t.side,
      entry: t.entry,
      exit: t.exitPrice,
      stop: t.initialStop,
      target: t.target,
      size: t.size,
      pnl: t.pnl,
      r: t.r,
      openedAt: t.entryTime * 1000,
      closedAt: (t.exitTime ?? t.entryTime) * 1000,
      source: 'replay',
      tradeId: t.id,
      setup: 'Práctica en replay',
      notes: '',
      tags: ['replay'],
    };
    journalStore.set((l) => [entry, ...l]);
    // captura un instante después, cuando el gráfico ya muestra la salida
    setTimeout(() => {
      const shot = captureChart(paneId);
      if (!shot) return;
      putShot(entry.id, shot)
        .then(() => journalStore.set((l) => l.map((e) => (e.id === entry.id ? { ...e, hasShot: true } : e))))
        .catch(() => { /* sin IndexedDB */ });
    }, 150);
  }
}

export interface PracticeStats {
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  net: number;
  netPct: number;
  profitFactor: number;
  avgR: number;
  totalR: number;
  bestR: number;
  worstR: number;
  maxDrawdownPct: number;
  maxLosingStreak: number;
  equity: { time: number; value: number }[];
}

export function practiceStats(trades: PracticeTrade[], capital: number): PracticeStats {
  const closed = trades.filter((t) => t.status === 'closed').sort((a, b) => (a.exitIndex ?? 0) - (b.exitIndex ?? 0));
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0);
  const losses = closed.filter((t) => (t.pnl ?? 0) < 0);
  const gw = wins.reduce((a, t) => a + (t.pnl ?? 0), 0);
  const gl = -losses.reduce((a, t) => a + (t.pnl ?? 0), 0);
  const net = closed.reduce((a, t) => a + (t.pnl ?? 0), 0);
  const rs = closed.map((t) => t.r ?? 0);
  let bal = capital;
  let peak = capital;
  let mdd = 0;
  let streak = 0;
  let maxStreak = 0;
  const equity: { time: number; value: number }[] = [];
  if (closed.length) equity.push({ time: closed[0].entryTime, value: capital });
  for (const t of closed) {
    bal += t.pnl ?? 0;
    peak = Math.max(peak, bal);
    if (peak > 0) mdd = Math.max(mdd, ((peak - bal) / peak) * 100);
    streak = (t.pnl ?? 0) < 0 ? streak + 1 : 0;
    maxStreak = Math.max(maxStreak, streak);
    const time = Math.max(t.exitTime ?? t.entryTime, (equity[equity.length - 1]?.time ?? 0) + 1);
    equity.push({ time, value: bal });
  }
  return {
    trades: closed.length,
    wins: wins.length,
    losses: losses.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    net,
    netPct: capital > 0 ? (net / capital) * 100 : 0,
    profitFactor: gl > 0 ? gw / gl : gw > 0 ? Infinity : 0,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0,
    totalR: rs.reduce((a, b) => a + b, 0),
    bestR: rs.length ? Math.max(...rs) : 0,
    worstR: rs.length ? Math.min(...rs) : 0,
    maxDrawdownPct: mdd,
    maxLosingStreak: maxStreak,
    equity,
  };
}

/** Vela al azar con historial detrás y al menos ~40 velas por delante para practicar */
export function randomReplayIndex(total: number): number {
  if (total < 60) return Math.max(10, Math.floor(total / 2));
  const lo = Math.max(50, Math.floor(total * 0.15));
  const hi = Math.max(lo, total - 40);
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}
