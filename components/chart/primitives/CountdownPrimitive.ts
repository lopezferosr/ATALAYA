import type { ISeriesPrimitiveAxisView } from 'lightweight-charts';
import { BasePrimitive } from './BasePrimitive';
import { formatDuration, nowSec } from '@/utils/timeframes';

/** Etiqueta en el eje de precios con la cuenta atrás hasta el cierre de la vela */
export class CountdownPrimitive extends BasePrimitive {
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastClose: number | null = null;
  private lastTime = 0;
  private tfSec = 60;
  private enabled = true;
  private color = '#2a2e39';

  setInfo(lastClose: number | null, lastTime: number, tfSec: number, enabled: boolean, color: string) {
    this.lastClose = lastClose;
    this.lastTime = lastTime;
    this.tfSec = tfSec;
    this.enabled = enabled;
    this.color = color;
    this.requestUpdate?.();
  }

  protected onAttached() {
    this.timer = setInterval(() => this.requestUpdate?.(), 1000);
  }

  protected onDetached() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  priceAxisViews(): ISeriesPrimitiveAxisView[] {
    if (!this.enabled || this.lastClose === null || !this.series) return [];
    const y = this.series.priceToCoordinate(this.lastClose);
    if (y === null) return [];
    const remaining = this.lastTime + this.tfSec - nowSec();
    if (remaining < 0) return [];
    return [
      {
        coordinate: () => y + 18,
        text: () => formatDuration(remaining),
        textColor: () => '#ffffff',
        backColor: () => this.color,
      },
    ];
  }
}
