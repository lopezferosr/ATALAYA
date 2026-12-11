import type { IPrimitivePaneView } from 'lightweight-charts';
import { BasePrimitive } from './BasePrimitive';
import type { DrawTarget } from './types';

export interface TimeBox {
  fromTime: number;
  toTime: number;
  top: number;
  bottom: number;
  color: string;
  fillColor: string;
  label: string;
  extend: boolean;
}

/** Cajas / zonas generadas por los scripts del usuario (rangos de sesión, etc.) */
export class BoxesPrimitive extends BasePrimitive {
  private boxes: TimeBox[] = [];

  setBoxes(boxes: TimeBox[]) {
    this.boxes = boxes;
    this.requestUpdate?.();
  }

  private readonly view: IPrimitivePaneView = {
    zOrder: () => 'bottom',
    renderer: () => ({
      draw: (target: DrawTarget) => {
        const conv = this.converter();
        if (!conv || this.boxes.length === 0) return;
        target.useMediaCoordinateSpace(({ context: ctx }) => {
          const W = conv.width();
          for (const b of this.boxes) {
            const x1 = conv.timeToX(b.fromTime);
            const x2raw = conv.timeToX(b.toTime + conv.interval);
            const yt = conv.priceToY(b.top);
            const yb = conv.priceToY(b.bottom);
            if (x1 === null || x2raw === null || yt === null || yb === null) continue;
            if (x2raw < 0 || x1 > W) {
              if (!b.extend || x1 > W) continue;
            }
            ctx.fillStyle = b.fillColor;
            ctx.fillRect(x1, yt, x2raw - x1, yb - yt);
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 1;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(x1, yt); ctx.lineTo(x2raw, yt);
            ctx.moveTo(x1, yb); ctx.lineTo(x2raw, yb);
            ctx.stroke();
            if (b.extend) {
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(x2raw, yt); ctx.lineTo(W, yt);
              ctx.moveTo(x2raw, yb); ctx.lineTo(W, yb);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.font = '10px sans-serif';
              ctx.fillStyle = b.color;
              ctx.textAlign = 'right';
              ctx.textBaseline = 'bottom';
              ctx.fillText(`H ${b.top.toFixed(conv.precision)}`, W - 6, yt - 2);
              ctx.textBaseline = 'top';
              ctx.fillText(`L ${b.bottom.toFixed(conv.precision)}`, W - 6, yb + 2);
            }
            if (b.label) {
              ctx.font = '10px sans-serif';
              ctx.fillStyle = b.color;
              ctx.textAlign = 'left';
              ctx.textBaseline = 'bottom';
              ctx.fillText(b.label, x1 + 3, yt - 2);
            }
          }
        });
      },
    }),
  };

  paneViews() {
    return [this.view];
  }
}
