import type { Candle, Timeframe } from '@/types';
import { alignTime } from './timeframes';

/**
 * Agrupa velas de una temporalidad menor en la temporalidad `tf`,
 * alineando por tiempo UTC (p. ej. 6 velas de 1h → 1 vela exacta de 6h: 00-06, 06-12…).
 * `shiftSec` desplaza el tiempo antes de alinear (útil para velas diarias de Yahoo
 * que empiezan a las 22:00/23:00 UTC del día anterior).
 */
export function aggregateCandles(candles: Candle[], tf: Timeframe, shiftSec = 0): Candle[] {
  const out: Candle[] = [];
  for (const c of candles) {
    const t = alignTime(c.time + shiftSec, tf);
    const last = out[out.length - 1];
    if (last && last.time === t) {
      last.high = Math.max(last.high, c.high);
      last.low = Math.min(last.low, c.low);
      last.close = c.close;
      last.volume += c.volume;
    } else if (!last || t > last.time) {
      out.push({ ...c, time: t });
    }
  }
  return out;
}
