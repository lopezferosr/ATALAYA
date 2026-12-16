import type { Candle, StrategyEvent, SymbolInfo, Timeframe } from '@/types';
import { scriptRunner } from './scriptRunner';
import { resolveAdapter, syntheticAdapter } from './marketData';
import { friendlyError } from '@/utils/friendlyError';
import type { FeedConfig } from './marketData';
import { DEFAULT_BACKTEST, markersToEvents, runBacktest } from './backtest';
import { isValidTf, tfSeconds } from '@/utils/timeframes';

/**
 * Resultados de un indicador sobre TODO el historial que da el proveedor, en varias
 * temporalidades. Cada temporalidad se calcula desde cero (sin la memoria del gráfico),
 * con señales solo al cierre de vela y las temporalidades superiores de la vela anterior
 * cerrada: el mismo cálculo que en el gráfico, sin repintado.
 */
export interface TfReport {
  tf: Timeframe;
  bars: number;
  from: number;
  to: number;
  trades: number;
  wins: number;
  winRate: number;
  /** pips netos (con el spread por operación descontado) */
  pips: number;
  grossWin: number;
  grossLoss: number;
  profitFactor: number;
  avgPips: number;
  maxDdPips: number;
  bestPips: number;
  worstPips: number;
  synthetic: boolean;
  error?: string;
}

export const REPORT_TFS: Timeframe[] = ['5m', '15m', '30m', '1h', '4h', '1D'];
const MAX_BARS = 20_000;

/** tamaño del pip: oro/plata 0.10 y 0.01 (precio con 2-3 decimales), divisas 0.0001 */
export function pipSizeFor(sym: SymbolInfo, precision: number): number {
  if (sym.symbol.startsWith('XAU')) return 0.1;
  if (sym.symbol.startsWith('XAG')) return 0.01;
  return Math.pow(10, -Math.max(0, precision - 1));
}

export async function runHistoryReport(opts: {
  code: string;
  params: Record<string, number | string | boolean>;
  sym: SymbolInfo;
  cfg: FeedConfig;
  precision: number;
  tfs?: Timeframe[];
  spreadPips: number;
  /** el gráfico está mostrando datos de ejemplo (sin conexión con el proveedor): se usan también aquí */
  useSynthetic?: boolean;
  onProgress?: (done: number, total: number, partial: TfReport[]) => void;
  signal?: AbortSignal;
}): Promise<TfReport[]> {
  const { code, params, sym, cfg, precision, spreadPips } = opts;
  const tfs = opts.tfs ?? REPORT_TFS;
  const adapter = opts.useSynthetic ? syntheticAdapter : resolveAdapter(sym, cfg);
  const pip = pipSizeFor(sym, precision);
  const cache = new Map<string, Promise<{ candles: Candle[]; synthetic: boolean }>>();
  const load = (tf: Timeframe) => {
    let p = cache.get(tf);
    if (!p) {
      p = adapter.fetchHistory(sym, tf, MAX_BARS, AbortSignal.timeout(60_000), true)
        .then((h) => ({ candles: h.candles, synthetic: h.feed === 'synthetic' }));
      cache.set(tf, p);
    }
    return p;
  };

  const out: TfReport[] = [];
  for (const tf of tfs) {
    if (opts.signal?.aborted) break;
    const empty: TfReport = { tf, bars: 0, from: 0, to: 0, trades: 0, wins: 0, winRate: 0, pips: 0, grossWin: 0, grossLoss: 0, profitFactor: 0, avgPips: 0, maxDdPips: 0, bestPips: 0, worstPips: 0, synthetic: false };
    try {
      const { candles, synthetic } = await load(tf);
      if (candles.length < 100) throw new Error('El proveedor no da historial suficiente');
      const base = { symbol: sym.symbol, timeframe: tf, tfSec: tfSeconds(tf), precision, mintick: Math.pow(10, -precision), lastClosed: true };
      // primera pasada para saber qué temporalidades superiores pide el script
      let r = await scriptRunner.run(code, candles, params, { ...base, htf: {} }, 60_000);
      const need = (r.requests ?? []).filter(isValidTf) as Timeframe[];
      if (need.length > 0 && !r.error) {
        const htf: Record<string, Candle[]> = {};
        await Promise.all(need.map(async (t) => {
          try { htf[t] = (await load(t)).candles; } catch { htf[t] = []; }
        }));
        r = await scriptRunner.run(code, candles, params, { ...base, htf }, 60_000);
      }
      if (r.error) throw new Error(r.error);
      const events: StrategyEvent[] = r.strategy?.length ? r.strategy : markersToEvents(r.markers);
      const bt = runBacktest(candles, events, { ...DEFAULT_BACKTEST, exitMode: 'script', sizeMode: 'qty', sizeValue: 1, spread: 0, commissionPct: 0, fill: 'nextOpen' });
      // la última vela puede estar abierta: no cuenta la operación que sigue abierta
      const closed = bt.trades.filter((t) => t.reason !== 'Fin del periodo');
      const pipsOf = (t: (typeof closed)[number]) => {
        const dir = t.side === 'long' ? 1 : -1;
        const g = t.exits.length
          ? t.exits.reduce((a, x) => a + (x.price - t.entryPrice) * dir * (x.qty / t.qty), 0)
          : (t.exitPrice - t.entryPrice) * dir;
        return g / pip - spreadPips;
      };
      let eq = 0, peak = 0, dd = 0, gw = 0, gl = 0, wins = 0, best = -Infinity, worst = Infinity;
      for (const t of closed) {
        const p = pipsOf(t);
        eq += p; peak = Math.max(peak, eq); dd = Math.max(dd, peak - eq);
        if (p > 0) { wins++; gw += p; } else gl += p;
        best = Math.max(best, p); worst = Math.min(worst, p);
      }
      out.push({
        ...empty, bars: candles.length, from: candles[0].time, to: candles[candles.length - 1].time,
        trades: closed.length, wins, winRate: closed.length ? (100 * wins) / closed.length : 0,
        pips: eq, grossWin: gw, grossLoss: gl, profitFactor: gl < 0 ? gw / Math.abs(gl) : gw > 0 ? Infinity : 0,
        avgPips: closed.length ? eq / closed.length : 0, maxDdPips: dd,
        bestPips: closed.length ? best : 0, worstPips: closed.length ? worst : 0, synthetic,
      });
    } catch (e) {
      out.push({ ...empty, error: friendlyError(e, 'No se pudo calcular') });
    }
    opts.onProgress?.(out.length, tfs.length, [...out]);
  }
  return out;
}
