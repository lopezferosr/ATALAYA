import type { IPrimitivePaneView } from 'lightweight-charts';
import { BasePrimitive } from './BasePrimitive';
import type { CoordConverter, DrawTarget } from './types';
import type { ScriptDrawBox, ScriptLabel, ScriptLine, ScriptSize } from '@/types';

export interface ScriptGraphics {
  bg: { from: number; to: number; color: string }[];
  boxes: ScriptDrawBox[];
  lines: ScriptLine[];
  labels: ScriptLabel[];
}

const EMPTY: ScriptGraphics = { bg: [], boxes: [], lines: [], labels: [] };
const FONT_PX: Record<ScriptSize, number> = { tiny: 9, small: 10.5, normal: 12, large: 14, huge: 18, auto: 10.5 };
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const DASH: Record<string, number[]> = { solid: [], dashed: [6, 4], dotted: [2, 3] };

type Ctx = CanvasRenderingContext2D;

/**
 * Dibujos de los scripts al estilo Pine: fondos por vela (bgcolor), cajas con texto
 * (box.new), líneas (line.new) y etiquetas con flecha (label.new).
 * Las cajas y fondos van detrás de las velas; líneas y etiquetas, delante.
 */
export class ScriptGraphicsPrimitive extends BasePrimitive {
  private g: ScriptGraphics = EMPTY;

  setGraphics(g: ScriptGraphics) {
    this.g = g;
    this.requestUpdate?.();
  }

  /** x del borde izquierdo/derecho de la vela que empieza en t */
  private barEdges(conv: CoordConverter, t: number): [number, number] | null {
    const x = conv.timeToX(t);
    if (x === null) return null;
    const half = (this.chart?.timeScale().options().barSpacing ?? 6) / 2;
    return [x - half, x + half];
  }

  private readonly back: IPrimitivePaneView = {
    zOrder: () => 'bottom',
    renderer: () => ({
      draw: (target: DrawTarget) => {
        const conv = this.converter();
        const g = this.g;
        if (!conv || (g.bg.length === 0 && g.boxes.length === 0)) return;
        target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          const W = conv.width();
          const H = mediaSize.height;
          for (const b of g.bg) {
            const a = this.barEdges(conv, b.from);
            const z = this.barEdges(conv, b.to);
            if (!a || !z || z[1] < 0 || a[0] > W) continue;
            ctx.fillStyle = b.color;
            ctx.fillRect(a[0], 0, z[1] - a[0], H);
          }
          for (const b of g.boxes) this.drawBox(ctx, conv, b, W);
        });
      },
    }),
  };

  private readonly front: IPrimitivePaneView = {
    zOrder: () => 'top',
    renderer: () => ({
      draw: (target: DrawTarget) => {
        const conv = this.converter();
        const g = this.g;
        if (!conv || (g.lines.length === 0 && g.labels.length === 0)) return;
        target.useMediaCoordinateSpace(({ context: ctx }) => {
          const W = conv.width();
          for (const l of g.lines) this.drawLine(ctx, conv, l, W);
          for (const l of g.labels) this.drawLabel(ctx, conv, l, W);
        });
      },
    }),
  };

  private drawBox(ctx: Ctx, conv: CoordConverter, b: ScriptDrawBox, W: number) {
    const x1 = conv.timeToX(b.t1);
    let x2 = conv.timeToX(b.t2);
    const y1 = conv.priceToY(b.top);
    const y2 = conv.priceToY(b.bottom);
    if (x1 === null || x2 === null || y1 === null || y2 === null) return;
    if (b.extend === 'right') x2 = Math.max(x2, W);
    if (x2 < 0 || x1 > W) return;
    const w = x2 - x1;
    const h = y2 - y1;
    if (b.bgColor) {
      ctx.fillStyle = b.bgColor;
      ctx.fillRect(x1, y1, w, h);
    }
    if (b.borderColor && b.borderWidth > 0) {
      ctx.strokeStyle = b.borderColor;
      ctx.lineWidth = b.borderWidth;
      ctx.setLineDash(DASH[b.borderStyle] ?? []);
      ctx.strokeRect(x1, y1, w, h);
      ctx.setLineDash([]);
    }
    if (b.text) {
      const px = FONT_PX[b.textSize] ?? 10.5;
      ctx.font = `${px}px ${FONT}`;
      ctx.fillStyle = b.textColor ?? '#787b86';
      const pad = 4;
      // con extensión a la derecha, el texto se queda dentro de la parte visible
      const right = Math.min(x2, W) - pad;
      const left = Math.max(x1, 0) + pad;
      ctx.textAlign = b.textHAlign;
      const tx = b.textHAlign === 'left' ? left : b.textHAlign === 'right' ? right : (left + right) / 2;
      ctx.textBaseline = b.textVAlign === 'top' ? 'top' : b.textVAlign === 'bottom' ? 'bottom' : 'middle';
      const ty = b.textVAlign === 'top' ? y1 + 2 : b.textVAlign === 'bottom' ? y2 - 2 : (y1 + y2) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x1, Math.min(y1, y2) - 1, w, Math.abs(h) + 2);
      if (Math.abs(h) >= px) ctx.clip();
      ctx.fillText(b.text, tx, ty);
      ctx.restore();
    }
  }

  private drawLine(ctx: Ctx, conv: CoordConverter, l: ScriptLine, W: number) {
    let x1 = conv.timeToX(l.t1);
    let x2 = conv.timeToX(l.t2);
    let y1 = conv.priceToY(l.p1);
    let y2 = conv.priceToY(l.p2);
    if (x1 === null || x2 === null || y1 === null || y2 === null) return;
    const dx = x2 - x1;
    const slope = dx === 0 ? 0 : (y2 - y1) / dx;
    if ((l.extend === 'right' || l.extend === 'both') && dx >= 0) {
      y2 = y2 + slope * (W - x2);
      x2 = W;
    }
    if ((l.extend === 'left' || l.extend === 'both') && dx >= 0) {
      y1 = y1 - slope * x1;
      x1 = 0;
    }
    if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > W) return;
    ctx.strokeStyle = l.color ?? '#2962ff';
    ctx.lineWidth = l.width;
    ctx.setLineDash(DASH[l.style] ?? []);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawLabel(ctx: Ctx, conv: CoordConverter, l: ScriptLabel, W: number) {
    const x = conv.timeToX(l.time);
    const y = conv.priceToY(l.price);
    if (x === null || y === null || x < -300 || x > W + 300) return;
    const px = FONT_PX[l.size] ?? 10.5;
    ctx.font = `${px}px ${FONT}`;
    const rows = l.text.split('\n');
    const lh = Math.round(px * 1.3);
    const tw = Math.max(1, ...rows.map((r) => ctx.measureText(r).width));
    const pad = 5;
    const bw = tw + pad * 2;
    const bh = rows.length * lh + pad * 1.2;
    const arrow = l.style === 'center' || l.style === 'none' ? 0 : 6;
    let bx = x - bw / 2;
    let by = y - bh / 2;
    if (l.style === 'up') by = y + arrow;
    else if (l.style === 'down') by = y - arrow - bh;
    else if (l.style === 'left') { bx = x + arrow; }
    else if (l.style === 'right') { bx = x - arrow - bw; }
    const bg = l.color;
    const hasBg = !!bg && !/rgba\([^)]*,\s*0(\.0+)?\)$/.test(bg);
    if (hasBg) {
      ctx.fillStyle = bg!;
      ctx.beginPath();
      const r = 3;
      ctx.moveTo(bx + r, by);
      ctx.arcTo(bx + bw, by, bx + bw, by + bh, r);
      ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
      ctx.arcTo(bx, by + bh, bx, by, r);
      ctx.arcTo(bx, by, bx + bw, by, r);
      ctx.closePath();
      ctx.fill();
      if (arrow) {
        ctx.beginPath();
        if (l.style === 'up') { ctx.moveTo(x, y); ctx.lineTo(x - arrow, by + 0.5); ctx.lineTo(x + arrow, by + 0.5); }
        else if (l.style === 'down') { ctx.moveTo(x, y); ctx.lineTo(x - arrow, by + bh - 0.5); ctx.lineTo(x + arrow, by + bh - 0.5); }
        else if (l.style === 'left') { ctx.moveTo(x, y); ctx.lineTo(bx + 0.5, y - arrow); ctx.lineTo(bx + 0.5, y + arrow); }
        else { ctx.moveTo(x, y); ctx.lineTo(bx + bw - 0.5, y - arrow); ctx.lineTo(bx + bw - 0.5, y + arrow); }
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = l.textColor ?? '#ffffff';
    ctx.textBaseline = 'top';
    ctx.textAlign = l.align;
    const tx = l.align === 'left' ? bx + pad : l.align === 'right' ? bx + bw - pad : bx + bw / 2;
    rows.forEach((row, i) => ctx.fillText(row, tx, by + pad * 0.6 + i * lh + (lh - px) / 2));
  }

  paneViews() {
    return [this.back, this.front];
  }
}
