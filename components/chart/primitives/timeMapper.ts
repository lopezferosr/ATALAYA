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

  /**
   * Lógico de un punto de dibujo: el de la vela que CONTIENE ese tiempo (como TradingView).
   * Un punto puesto a las 10:00 en 1h cae en la vela de las 08:00 en 4h (no entre dos velas),
   * y uno puesto en 4h a las 08:00 cae en la vela de las 08:00 en 15m. Así los dibujos no se
   * desplazan de lado al cambiar de temporalidad. Si el tiempo cae en un hueco sin velas
   * (fin de semana), va a la vela más cercana.
   */
  timeToLogicalSnapped(t: number): number | null {
    const c = this.candles;
    const n = c.length;
    if (n === 0) return null;
    const iv = this.interval;
    if (t < c[0].time) return Math.floor((t - c[0].time) / iv + 1e-9);
    if (t >= c[n - 1].time) return n - 1 + Math.floor((t - c[n - 1].time) / iv + 1e-9);
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (c[mid].time <= t) lo = mid;
      else hi = mid;
    }
    const end = c[lo].time + iv;
    if (t < end) return lo;
    return t - end < c[hi].time - t ? lo : hi;
  }

  /** Índice de vela más cercano a un lógico */
  nearestIndex(l: number): number {
    return Math.max(0, Math.min(this.candles.length - 1, Math.round(l)));
  }

  candleAt(i: number): Candle | undefined {
    return this.candles[i];
  }
}
