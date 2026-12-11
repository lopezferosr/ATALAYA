import type { Candle, ScriptResult, Timeframe } from '@/types';
import { scriptRunner } from './scriptRunner';
import { loadHtfCandles } from './htfData';
import { getChart } from '@/utils/chartRegistry';
import { isValidTf, tfEnd, tfSeconds } from '@/utils/timeframes';

/**
 * Ejecuta un script sobre las velas de un panel con el mismo contexto que en el gráfico
 * (símbolo, temporalidad y velas de otras temporalidades para request.security).
 */
export async function runScriptForPane(paneId: string, code: string, candles: Candle[], params: Record<string, number | string | boolean>): Promise<ScriptResult> {
  const entry = getChart(paneId);
  const symbol = entry?.symbol() ?? '';
  const timeframe = entry?.timeframe() ?? ('1h' as Timeframe);
  const precision = entry?.precision?.() ?? 2;
  const feed = entry?.feed?.() ?? null;
  const last = candles[candles.length - 1];
  const base = {
    symbol, timeframe, tfSec: tfSeconds(timeframe), precision, mintick: Math.pow(10, -precision),
    lastClosed: last ? Date.now() / 1000 >= tfEnd(last.time, timeframe) : true,
  };
  const loadAll = async (tfs: string[]) => {
    const htf: Record<string, Candle[]> = {};
    if (!feed) return htf;
    await Promise.all(tfs.filter(isValidTf).map(async (tf) => {
      htf[tf] = await loadHtfCandles(feed.sym, tf as Timeframe, feed.cfg, candles);
    }));
    return htf;
  };
  let result = await scriptRunner.run(code, candles, params, { ...base, htf: {} });
  const missing = (result.requests ?? []).filter(isValidTf);
  if (missing.length > 0) result = await scriptRunner.run(code, candles, params, { ...base, htf: await loadAll(missing) });
  return result;
}
