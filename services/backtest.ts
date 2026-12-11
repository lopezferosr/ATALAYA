import type { Candle, ScriptMarker } from '@/types';

export type BacktestMode = 'long' | 'short' | 'both';

export interface BacktestOptions {
  capital: number;
  /** % del capital por operación */
  sizePct: number;
  /** comisión por lado, % del nominal */
  commissionPct: number;
  mode: BacktestMode;
  /** stop / objetivo opcionales en % desde la entrada (0 = sin) */
  stopPct: number;
  takePct: number;
  /** ejecución: apertura de la vela siguiente (sin mirar el futuro) o cierre de la vela de la señal */
  fill: 'nextOpen' | 'close';
}

export interface BtTrade {
  side: 'long' | 'short';
  entryIndex: number;
  entryTime: number;
  entryPrice: number;
  exitIndex: number;
  exitTime: number;
  exitPrice: number;
  qty: number;
  pnl: number;
  pnlPct: number;
  reason: 'señal' | 'stop' | 'objetivo' | 'fin';
  bars: number;
}

export interface BacktestResult {
  trades: BtTrade[];
  equity: { time: number; value: number }[];
  buyHold: { time: number; value: number }[];
  stats: {
    netProfit: number;
    netPct: number;
    trades: number;
    winRate: number;
    profitFactor: number;
    maxDrawdown: number;
    maxDrawdownPct: number;
    avgTrade: number;
    avgWin: number;
    avgLoss: number;
    largestWin: number;
    largestLoss: number;
    avgBars: number;
    buyHoldPct: number;
    commissions: number;
  };
  signals: number;
}

/** Convierte las marcas del script en señales: flecha arriba = compra, flecha abajo = venta */
export function markersToSignals(markers: ScriptMarker[]): { index: number; side: 'buy' | 'sell' }[] {
  return markers
    .filter((m) => m.shape === 'arrowUp' || m.shape === 'arrowDown')
    .map((m) => ({ index: m.index, side: m.shape === 'arrowUp' ? ('buy' as const) : ('sell' as const) }))
    .sort((a, b) => a.index - b.index);
}

/**
 * Backtest vela a vela. Las señales se ejecutan en la apertura de la vela siguiente
 * (o en el cierre de la vela de la señal), una posición a la vez. Compra cierra un corto
 * y abre largo; venta cierra un largo y abre corto, según el modo. Stop y objetivo
 * se comprueban con el máximo/mínimo de cada vela; si ambos se tocan en la misma vela
 * se asume el stop (criterio conservador).
 */
export function runBacktest(candles: Candle[], signals: { index: number; side: 'buy' | 'sell' }[], o: BacktestOptions): BacktestResult {
  const n = candles.length;
  const trades: BtTrade[] = [];
  const equity: { time: number; value: number }[] = [];
  let cash = o.capital;
  let commissions = 0;
  type Pos = { side: 'long' | 'short'; qty: number; entry: number; index: number; stop: number | null; take: number | null };
  let pos = null as Pos | null;
  const byIndex = new Map<number, 'buy' | 'sell'>();
  for (const s of signals) byIndex.set(s.index, s.side); // la última del índice manda

  const fee = (notional: number) => (notional * o.commissionPct) / 100;

  const close = (i: number, price: number, reason: BtTrade['reason']) => {
    if (!pos) return;
    const gross = (pos.side === 'long' ? price - pos.entry : pos.entry - price) * pos.qty;
    const f = fee(price * pos.qty);
    commissions += f;
    const entryFee = fee(pos.entry * pos.qty);
    cash += gross - f;
    const pnl = gross - f - entryFee;
    trades.push({
      side: pos.side,
      entryIndex: pos.index, entryTime: candles[pos.index].time, entryPrice: pos.entry,
      exitIndex: i, exitTime: candles[i].time, exitPrice: price,
      qty: pos.qty, pnl, pnlPct: (pnl / (pos.entry * pos.qty)) * 100, reason, bars: i - pos.index,
    });
    pos = null;
  };

  const open = (i: number, side: 'long' | 'short', price: number) => {
    if (cash <= 0 || price <= 0) return;
    const qty = (cash * o.sizePct) / 100 / price;
    const f = fee(price * qty);
    commissions += f;
    cash -= f;
    pos = {
      side, qty, entry: price, index: i,
      stop: o.stopPct > 0 ? price * (side === 'long' ? 1 - o.stopPct / 100 : 1 + o.stopPct / 100) : null,
      take: o.takePct > 0 ? price * (side === 'long' ? 1 + o.takePct / 100 : 1 - o.takePct / 100) : null,
    };
  };

  const act = (i: number, sig: 'buy' | 'sell', price: number) => {
    if (sig === 'buy') {
      if (pos?.side === 'short') close(i, price, 'señal');
      if (!pos && o.mode !== 'short') open(i, 'long', price);
    } else {
      if (pos?.side === 'long') close(i, price, 'señal');
      if (!pos && o.mode !== 'long') open(i, 'short', price);
    }
  };

  let pendingSig: 'buy' | 'sell' | null = null;
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    // 1) señal de la vela anterior en la apertura
    if (pendingSig) {
      act(i, pendingSig, c.open);
      pendingSig = null;
    }
    // 2) stop / objetivo dentro de la vela (no en la vela de entrada si se entró al cierre)
    const p = pos;
    if (p && !(o.fill === 'close' && p.index === i)) {
      const hitStop = p.stop !== null && (p.side === 'long' ? c.low <= p.stop : c.high >= p.stop);
      const hitTake = p.take !== null && (p.side === 'long' ? c.high >= p.take : c.low <= p.take);
      // si la vela abre ya más allá del stop/objetivo, se ejecuta a la apertura
      if (hitStop) close(i, p.side === 'long' ? Math.min(c.open, p.stop!) : Math.max(c.open, p.stop!), 'stop');
      else if (hitTake) close(i, p.side === 'long' ? Math.max(c.open, p.take!) : Math.min(c.open, p.take!), 'objetivo');
    }
    // 3) señal de esta vela
    const sig = byIndex.get(i);
    if (sig) {
      if (o.fill === 'close') act(i, sig, c.close);
      else pendingSig = sig;
    }
    // 4) equity a precio de cierre
    const cur = pos;
    const open_ = cur ? (cur.side === 'long' ? c.close - cur.entry : cur.entry - c.close) * cur.qty : 0;
    equity.push({ time: c.time, value: cash + open_ });
  }
  if (pos && n > 0) {
    close(n - 1, candles[n - 1].close, 'fin');
    equity[n - 1] = { time: candles[n - 1].time, value: cash };
  }

  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossWin = wins.reduce((a, t) => a + t.pnl, 0);
  const grossLoss = -losses.reduce((a, t) => a + t.pnl, 0);
  let peak = o.capital, mdd = 0, mddPct = 0;
  for (const e of equity) {
    peak = Math.max(peak, e.value);
    const dd = peak - e.value;
    if (dd > mdd) mdd = dd;
    if (peak > 0) mddPct = Math.max(mddPct, (dd / peak) * 100);
  }
  const final = equity.length ? equity[equity.length - 1].value : o.capital;
  const first = candles[0]?.close ?? 0;
  const buyHold = first ? candles.map((c) => ({ time: c.time, value: o.capital * (c.close / first) })) : [];

  return {
    trades,
    equity,
    buyHold,
    signals: signals.length,
    stats: {
      netProfit: final - o.capital,
      netPct: ((final - o.capital) / o.capital) * 100,
      trades: trades.length,
      winRate: trades.length ? (wins.length / trades.length) * 100 : 0,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0,
      maxDrawdown: mdd,
      maxDrawdownPct: mddPct,
      avgTrade: trades.length ? (final - o.capital) / trades.length : 0,
      avgWin: wins.length ? grossWin / wins.length : 0,
      avgLoss: losses.length ? -grossLoss / losses.length : 0,
      largestWin: wins.reduce((a, t) => Math.max(a, t.pnl), 0),
      largestLoss: losses.reduce((a, t) => Math.min(a, t.pnl), 0),
      avgBars: trades.length ? trades.reduce((a, t) => a + t.bars, 0) / trades.length : 0,
      buyHoldPct: first ? ((candles[n - 1].close - first) / first) * 100 : 0,
      commissions,
    },
  };
}
