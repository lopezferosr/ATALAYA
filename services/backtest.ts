import type { Candle, ScriptMarker, StrategyEvent } from '@/types';

export type BacktestMode = 'long' | 'short' | 'both';

export interface BacktestOptions {
  capital: number;
  /** pct: % del saldo por operación · risk: % del saldo arriesgado hasta el SL · qty: unidades fijas */
  sizeMode: 'pct' | 'risk' | 'qty';
  sizeValue: number;
  /** comisión por lado, % del nominal */
  commissionPct: number;
  /** spread en precio (se paga la mitad al entrar y la mitad al salir) */
  spread: number;
  mode: BacktestMode;
  /** script: SL/TP y salidas del indicador · custom: SL/TP propios del probador */
  exitMode: 'script' | 'custom';
  stopType: 'none' | 'pct' | 'atr';
  stopValue: number;
  takeType: 'none' | 'pct' | 'atr' | 'rr';
  takeValue: number;
  /** ejecución de las señales sin precio: apertura de la vela siguiente o cierre de la vela de la señal */
  fill: 'nextOpen' | 'close';
  /** rango de fechas (segundos epoch, inclusive); 0 = sin límite */
  from: number;
  to: number;
}

export const DEFAULT_BACKTEST: BacktestOptions = {
  capital: 10000, sizeMode: 'risk', sizeValue: 1, commissionPct: 0, spread: 0, mode: 'both',
  exitMode: 'script', stopType: 'atr', stopValue: 1.5, takeType: 'rr', takeValue: 2, fill: 'nextOpen', from: 0, to: 0,
};

export interface BtExit { index: number; time: number; price: number; qty: number; reason: string }

export interface BtTrade {
  side: 'long' | 'short';
  entryIndex: number;
  entryTime: number;
  entryPrice: number;
  exitIndex: number;
  exitTime: number;
  /** precio medio de salida */
  exitPrice: number;
  qty: number;
  stop: number | null;
  target: number | null;
  pnl: number;
  pnlPct: number;
  /** resultado en múltiplos del riesgo inicial (si hay SL) */
  r: number | null;
  reason: string;
  comment: string;
  bars: number;
  exits: BtExit[];
}

export interface SideStats { trades: number; wins: number; winRate: number; net: number; profitFactor: number }

export interface BacktestStats {
  netProfit: number;
  netPct: number;
  grossProfit: number;
  grossLoss: number;
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  profitFactor: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  avgTrade: number;
  avgWin: number;
  avgLoss: number;
  winLossRatio: number;
  largestWin: number;
  largestLoss: number;
  avgBars: number;
  buyHoldPct: number;
  costs: number;
  avgR: number | null;
  totalR: number | null;
  maxConsecLosses: number;
  long: SideStats;
  short: SideStats;
}

export interface BacktestResult {
  trades: BtTrade[];
  equity: { time: number; value: number }[];
  drawdown: { time: number; value: number }[];
  buyHold: { time: number; value: number }[];
  monthly: { month: string; pnl: number; pct: number }[];
  stats: BacktestStats;
  signals: number;
  /** las salidas vienen del propio indicador (strategy.close) */
  scriptExits: boolean;
  /** entradas descartadas por no tener SL con tamaño por riesgo */
  skippedNoStop: number;
  range: { from: number; to: number };
}

/** Marcas del script → entradas: flecha arriba = compra, flecha abajo = venta */
export function markersToEvents(markers: ScriptMarker[]): StrategyEvent[] {
  return markers
    .filter((m) => m.shape === 'arrowUp' || m.shape === 'arrowDown')
    .sort((a, b) => a.index - b.index)
    .map((m) => ({ type: 'entry' as const, index: m.index, side: m.shape === 'arrowUp' ? ('long' as const) : ('short' as const), nextOpen: false, comment: m.text }));
}

function atrSeries(c: Candle[], len = 14): number[] {
  const out = new Array<number>(c.length).fill(0);
  let a = 0;
  for (let i = 0; i < c.length; i++) {
    const tr = i === 0 ? c[i].high - c[i].low : Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close));
    a = i < len ? (a * i + tr) / (i + 1) : (a * (len - 1) + tr) / len;
    out[i] = a;
  }
  return out;
}

/**
 * Backtest vela a vela, una posición a la vez.
 * - Con strategy.entry/close el indicador manda (sus SL/TP, parciales, break even…).
 * - Con buy()/sell() (o en modo «SL/TP del probador»), el probador comprueba SL y TP con el
 *   máximo y el mínimo de cada vela; si se tocan los dos en la misma vela cuenta el SL.
 * - Una señal contraria cierra la posición y abre la nueva (según la dirección permitida).
 */
export function runBacktest(candles: Candle[], events: StrategyEvent[], o: BacktestOptions): BacktestResult {
  const n = candles.length;
  const i0 = o.from > 0 ? Math.max(0, candles.findIndex((c) => c.time >= o.from)) : 0;
  let i1 = n - 1;
  if (o.to > 0) {
    while (i1 > 0 && candles[i1].time > o.to) i1--;
  }
  const hasScriptCloses = events.some((e) => e.type === 'close');
  const scriptExits = o.exitMode === 'script' && hasScriptCloses;
  const atr = atrSeries(candles);

  const byIndex = new Map<number, StrategyEvent[]>();
  for (const e of events) {
    if (e.index < 0 || e.index >= n) continue;
    const l = byIndex.get(e.index);
    if (l) l.push(e);
    else byIndex.set(e.index, [e]);
  }

  const trades: BtTrade[] = [];
  const equity: { time: number; value: number }[] = [];
  let cash = o.capital;
  let costs = 0;
  let skippedNoStop = 0;
  type Pos = {
    side: 'long' | 'short'; qty: number; initQty: number; entry: number; index: number; stop: number | null; target: number | null;
    risk: number | null; fees: number; realized: number; exits: BtExit[]; comment: string; atClose: boolean;
  };
  let pos = null as Pos | null;
  let pending: (StrategyEvent & { type: 'entry' })[] = [];

  const half = o.spread / 2;
  const fee = (notional: number) => (Math.abs(notional) * o.commissionPct) / 100;
  const dirOf = (side: 'long' | 'short') => (side === 'long' ? 1 : -1);

  const exitPart = (i: number, rawPrice: number, qty: number, reason: string) => {
    if (!pos || qty <= 0) return;
    const q = Math.min(qty, pos.qty);
    const d = dirOf(pos.side);
    const px = rawPrice - d * half;
    const f = fee(px * q);
    const gross = (px - pos.entry) * d * q;
    costs += f + half * q;
    cash += gross - f;
    pos.realized += gross - f;
    pos.fees += f;
    pos.qty -= q;
    pos.exits.push({ index: i, time: candles[i].time, price: rawPrice, qty: q, reason });
    if (pos.qty <= pos.initQty * 1e-9) {
      const p = pos;
      const pnl = p.realized;
      const exitQty = p.exits.reduce((a, x) => a + x.qty, 0);
      const avgExit = p.exits.reduce((a, x) => a + x.price * x.qty, 0) / (exitQty || 1);
      trades.push({
        side: p.side, entryIndex: p.index, entryTime: candles[p.index].time, entryPrice: p.entry,
        exitIndex: i, exitTime: candles[i].time, exitPrice: avgExit, qty: p.initQty, stop: p.stop, target: p.target,
        pnl, pnlPct: (pnl / (p.entry * p.initQty)) * 100, r: p.risk && p.risk > 0 ? pnl / p.risk : null,
        reason, comment: p.comment, bars: i - p.index, exits: p.exits,
      });
      pos = null;
    }
  };

  const open = (i: number, e: StrategyEvent & { type: 'entry' }, rawPrice: number, atClose: boolean) => {
    if (o.mode === 'long' && e.side === 'short') return;
    if (o.mode === 'short' && e.side === 'long') return;
    if (i < i0 || i > i1) return;
    const d = dirOf(e.side);
    const px = rawPrice + d * half;
    let stop: number | null = null;
    let target: number | null = null;
    if (o.exitMode === 'script' && e.sl !== undefined) {
      stop = e.sl;
      target = e.tp ?? null;
    } else if (o.exitMode === 'custom' || e.sl === undefined) {
      const a = atr[i] ?? 0;
      const dist = o.stopType === 'pct' ? (rawPrice * o.stopValue) / 100 : o.stopType === 'atr' ? a * o.stopValue : 0;
      if (dist > 0) stop = rawPrice - d * dist;
      const tdist = o.takeType === 'pct' ? (rawPrice * o.takeValue) / 100 : o.takeType === 'atr' ? a * o.takeValue : o.takeType === 'rr' && dist > 0 ? dist * o.takeValue : 0;
      if (tdist > 0) target = rawPrice + d * tdist;
    }
    if (stop !== null && (stop - px) * d >= 0) stop = null; // SL al otro lado: no válido
    const equityNow = Math.max(0, cash);
    let qty = 0;
    if (o.sizeMode === 'qty') qty = o.sizeValue;
    else if (o.sizeMode === 'pct') qty = (equityNow * o.sizeValue) / 100 / px;
    else {
      if (stop === null) { skippedNoStop++; return; }
      qty = (equityNow * o.sizeValue) / 100 / Math.abs(px - stop);
    }
    if (!(qty > 0) || !Number.isFinite(qty)) return;
    const f = fee(px * qty);
    costs += f + half * qty;
    cash -= f;
    pos = {
      side: e.side, qty, initQty: qty, entry: px, index: i, stop, target,
      risk: stop !== null ? Math.abs(px - stop) * qty : null, fees: f, realized: -f, exits: [], comment: e.comment, atClose,
    };
  };

  const handleEntry = (i: number, e: StrategyEvent & { type: 'entry' }, price: number, atClose: boolean) => {
    if (pos && pos.side === e.side) return; // ya en esa dirección: una operación a la vez
    if (pos) exitPart(i, price, pos.qty, 'Señal contraria');
    open(i, e, price, atClose);
  };

  let firstEq = -1;
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    // 1) entradas pendientes en la apertura
    if (pending.length) {
      for (const e of pending) handleEntry(i, e, e.price ?? c.open, false);
      pending = [];
    }
    // 2) SL / TP gestionados por el probador
    const p = pos;
    if (p && !scriptExits && !(p.atClose && p.index === i)) {
      const long = p.side === 'long';
      const hitStop = p.stop !== null && (long ? c.low <= p.stop : c.high >= p.stop);
      const hitTake = p.target !== null && (long ? c.high >= p.target : c.low <= p.target);
      if (hitStop) exitPart(i, long ? Math.min(c.open, p.stop!) : Math.max(c.open, p.stop!), p.qty, 'SL');
      else if (hitTake) exitPart(i, long ? Math.max(c.open, p.target!) : Math.min(c.open, p.target!), p.qty, 'TP');
    }
    // 3) eventos del script en esta vela, en su orden
    for (const e of byIndex.get(i) ?? []) {
      if (e.type === 'close') {
        if (!scriptExits || !pos) continue;
        const q = e.fraction ? pos.initQty * e.fraction : pos.qty;
        exitPart(i, e.price ?? c.close, q, e.comment || 'Cierre');
      } else {
        const next = e.price === undefined && (e.nextOpen || (!hasScriptCloses && o.fill === 'nextOpen'));
        if (next) pending.push(e);
        else handleEntry(i, e, e.price ?? c.close, true);
      }
    }
    // 4) fin del rango: cierra lo abierto
    if (i === i1 && pos) exitPart(i, c.close, pos.qty, 'Fin del periodo');
    if (i >= i0 && i <= i1) {
      if (firstEq < 0) firstEq = i;
      const cur = pos;
      const unreal = cur ? (c.close - cur.entry) * dirOf(cur.side) * cur.qty : 0;
      equity.push({ time: c.time, value: cash + unreal });
    }
    if (i === i1) pending = [];
  }

  // ── Estadísticas ──
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossProfit = wins.reduce((a, t) => a + t.pnl, 0);
  const grossLoss = -losses.reduce((a, t) => a + t.pnl, 0);
  let peak = o.capital, mdd = 0, mddPct = 0;
  const drawdown: { time: number; value: number }[] = [];
  for (const e of equity) {
    peak = Math.max(peak, e.value);
    const dd = peak - e.value;
    if (dd > mdd) mdd = dd;
    const pct = peak > 0 ? (dd / peak) * 100 : 0;
    mddPct = Math.max(mddPct, pct);
    drawdown.push({ time: e.time, value: -pct });
  }
  const final = equity.length ? equity[equity.length - 1].value : o.capital;
  const first = firstEq >= 0 ? candles[firstEq].close : 0;
  const buyHold = first ? equity.map((e, k) => ({ time: e.time, value: o.capital * (candles[firstEq + k].close / first) })) : [];
  const withR = trades.filter((t) => t.r !== null);
  let streak = 0, maxStreak = 0;
  for (const t of trades) { streak = t.pnl <= 0 ? streak + 1 : 0; maxStreak = Math.max(maxStreak, streak); }
  const side = (s: 'long' | 'short'): SideStats => {
    const l = trades.filter((t) => t.side === s);
    const w = l.filter((t) => t.pnl > 0);
    const gw = w.reduce((a, t) => a + t.pnl, 0);
    const gl = -l.filter((t) => t.pnl <= 0).reduce((a, t) => a + t.pnl, 0);
    return { trades: l.length, wins: w.length, winRate: l.length ? (w.length / l.length) * 100 : 0, net: l.reduce((a, t) => a + t.pnl, 0), profitFactor: gl > 0 ? gw / gl : gw > 0 ? Infinity : 0 };
  };

  // resultado por mes (por fecha de salida), en % del saldo al empezar el mes
  const monthly: { month: string; pnl: number; pct: number }[] = [];
  let bal = o.capital;
  for (const t of trades) {
    const d = new Date(t.exitTime * 1000);
    const m = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    let row = monthly[monthly.length - 1];
    if (!row || row.month !== m) { row = { month: m, pnl: 0, pct: 0 }; monthly.push(row); (row as { start?: number }).start = bal; }
    row.pnl += t.pnl;
    bal += t.pnl;
    const start = (row as { start?: number }).start ?? o.capital;
    row.pct = start > 0 ? (row.pnl / start) * 100 : 0;
  }

  return {
    trades,
    equity,
    drawdown,
    buyHold,
    monthly: monthly.map(({ month, pnl, pct }) => ({ month, pnl, pct })),
    signals: events.filter((e) => e.type === 'entry').length,
    scriptExits,
    skippedNoStop,
    range: { from: candles[i0]?.time ?? 0, to: candles[i1]?.time ?? 0 },
    stats: {
      netProfit: final - o.capital,
      netPct: ((final - o.capital) / o.capital) * 100,
      grossProfit,
      grossLoss,
      trades: trades.length,
      wins: wins.length,
      losses: losses.length,
      winRate: trades.length ? (wins.length / trades.length) * 100 : 0,
      profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
      maxDrawdown: mdd,
      maxDrawdownPct: mddPct,
      avgTrade: trades.length ? trades.reduce((a, t) => a + t.pnl, 0) / trades.length : 0,
      avgWin: wins.length ? grossProfit / wins.length : 0,
      avgLoss: losses.length ? -grossLoss / losses.length : 0,
      winLossRatio: losses.length && grossLoss > 0 && wins.length ? grossProfit / wins.length / (grossLoss / losses.length) : 0,
      largestWin: wins.reduce((a, t) => Math.max(a, t.pnl), 0),
      largestLoss: losses.reduce((a, t) => Math.min(a, t.pnl), 0),
      avgBars: trades.length ? trades.reduce((a, t) => a + t.bars, 0) / trades.length : 0,
      buyHoldPct: first && i1 >= 0 ? ((candles[i1].close - first) / first) * 100 : 0,
      costs,
      avgR: withR.length ? withR.reduce((a, t) => a + (t.r ?? 0), 0) / withR.length : null,
      totalR: withR.length ? withR.reduce((a, t) => a + (t.r ?? 0), 0) : null,
      maxConsecLosses: maxStreak,
      long: side('long'),
      short: side('short'),
    },
  };
}
