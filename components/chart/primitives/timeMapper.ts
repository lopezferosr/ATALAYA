import type { Candle } from '@/types';

/**
 * Convierte tiempo ⇄ índice lógico (fraccional) usando las velas cargadas.
 * Permite extrapolar más allá de la última vela, de modo que los dibujos
 * se pueden colocar en el futuro y sobreviven a cambios de temporalidad.
 */
export class TimeMapper {
  constructor(private candles: Candle[], private interval: number) {}

  get all(): Candle[] {
    return this.candles;
  }

  get length() {
    return this.candles.length;
  }

  timeToLogical(t: number): number | null {
    const c = this.candles;
    const n = c.length;
    if (n === 0) return null;
    if (t <= c[0].time) return (t - c[0].time) / this.interval;
    if (t >= c[n - 1].time) return n - 1 + (t - c[n - 1].time) / this.interval;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (c[mid].time <= t) lo = mid;
      else hi = mid;
    }
    const span = c[hi].time - c[lo].time || this.interval;
    return lo + (t - c[lo].time) / span;
  }

  logicalToTime(l: number): number | null {
    const c = this.candles;
    const n = c.length;
    if (n === 0) return null;
    if (l <= 0) return c[0].time + l * this.interval;
    if (l >= n - 1) return c[n - 1].time + (l - (n - 1)) * this.interval;
    const i = Math.floor(l);
    const f = l - i;
    return c[i].time + f * (c[i + 1].time - c[i].time);
  }

  /** Índice de vela más cercano a un lógico */
  nearestIndex(l: number): number {
    return Math.max(0, Math.min(this.candles.length - 1, Math.round(l)));
  }

  candleAt(i: number): Candle | undefined {
    return this.candles[i];
  }
}
