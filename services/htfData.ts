import type { Candle, SymbolInfo, Timeframe } from '@/types';
import { resolveAdapter } from './marketData';
import type { FeedConfig } from './marketData';
import { aggregateCandles } from '@/utils/candles';
import { isValidTf, tfSeconds } from '@/utils/timeframes';

/**
 * Velas de otras temporalidades para request.security() de los scripts.
 * Se descargan del mismo proveedor que el gráfico y se guardan en memoria;
 * se vuelven a pedir cuando empieza una vela nueva de esa temporalidad
 * (los scripts sólo usan velas ya cerradas, así que no hace falta más).
 * Si el proveedor falla o el símbolo es sintético, se construyen agrupando
 * las velas del propio gráfico.
 */
interface Entry {
  candles: Candle[];
  fetchedAt: number;
  promise?: Promise<Candle[]>;
}

const cache = new Map<string, Entry>();
/** velas de respaldo (agrupadas del gráfico) en lugar de las reales del proveedor */
const partialHtf = new WeakSet<Candle[]>();
export const isPartialHtf = (c: Candle[]) => partialHtf.has(c);
const MAX_AGE_MS = 15 * 60_000;

function fresh(e: Entry | undefined, tf: Timeframe, chartLast: number): boolean {
  if (!e || e.candles.length === 0) return false;
  const age = Date.now() - e.fetchedAt;
  if (age > MAX_AGE_MS) return false;
  // no pedir más de una vez por minuto aunque el proveedor aún no tenga la vela nueva
  if (age < 60_000) return true;
  const last = e.candles[e.candles.length - 1];
  // si el gráfico ya está en una vela posterior a la última vela HTF, falta la nueva vela
  return chartLast < last.time + tfSeconds(tf);
}

export async function loadHtfCandles(sym: SymbolInfo, tf: Timeframe, cfg: FeedConfig, chart: Candle[]): Promise<Candle[]> {
  if (!isValidTf(tf)) return [];
  const chartLast = chart[chart.length - 1]?.time ?? 0;
  const fallback = () => aggregateCandles(chart, tf);
  if (sym.provider === 'synthetic') return fallback();
  const markPartial = (c: Candle[]) => { partialHtf.add(c); return c; };
  const key = `${sym.symbol}|${sym.provider}|${sym.providerSymbol ?? ''}|${tf}`;
  const e = cache.get(key);
  if (e && fresh(e, tf, chartLast)) return e.candles;
  if (e?.promise) return e.promise;
  const promise = (async () => {
    try {
      const h = await resolveAdapter(sym, cfg).fetchHistory(sym, tf, 1000, AbortSignal.timeout(15_000));
      if (h.feed === 'synthetic' || h.candles.length === 0) throw new Error('sin datos');
      cache.set(key, { candles: h.candles, fetchedAt: Date.now() });
      return h.candles;
    } catch {
      const agg = markPartial(fallback());
      // reintento en 2 minutos
      cache.set(key, { candles: agg, fetchedAt: Date.now() - MAX_AGE_MS + 120_000 });
      return agg;
    }
  })();
  cache.set(key, { candles: e?.candles ?? [], fetchedAt: e?.fetchedAt ?? 0, promise });
  return promise;
}
