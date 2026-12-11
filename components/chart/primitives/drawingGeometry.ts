import type { Drawing } from '@/types';
import { formatDuration } from '@/utils/timeframes';
import { hexToRgba } from '@/utils/format';
import type { CoordConverter } from './types';

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_COLORS = ['#787b86', '#f23645', '#ff9800', '#4caf50', '#089981', '#00bcd4', '#787b86'];
const HANDLE_R = 5;

export type HitPart = 'p0' | 'p1' | 'body' | 'stop' | 'target';

type Ctx = CanvasRenderingContext2D;

function fmt(p: number, precision: number) {
  return p.toFixed(precision);
}

function label(ctx: Ctx, text: string, x: number, y: number, bg: string, fg = '#ffffff', align: 'left' | 'center' | 'right' = 'center') {
  ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const lines = text.split('\n');
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12;
  const h = lines.length * 14 + 6;
  let left = x - w / 2;
  if (align === 'left') left = x;
  if (align === 'right') left = x - w;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(left, y - h / 2, w, h, 3);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, left + w / 2, y - h / 2 + 10 + i * 14));
}

function handle(ctx: Ctx, x: number, y: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, HANDLE_R, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

interface Pts {
  x1: number; y1: number; x2: number; y2: number;
}

function pts(d: Drawing, c: CoordConverter): Pts | null {
  const a = d.points[0];
  const b = d.points[1] ?? a;
  const x1 = c.timeToX(a.time);
  const y1 = c.priceToY(a.price);
  const x2 = c.timeToX(b.time);
  const y2 = c.priceToY(b.price);
  if (x1 === null || y1 === null || x2 === null || y2 === null) return null;
  return { x1, y1, x2, y2 };
}

export function renderDrawing(ctx: Ctx, d: Drawing, c: CoordConverter, selected: boolean) {
  const p = pts(d, c);
  if (!p) return;
  const { x1, y1, x2, y2 } = p;
  const W = c.width();
  ctx.save();
  ctx.lineWidth = d.lineWidth;
  ctx.strokeStyle = d.color;
  ctx.setLineDash([]);

  switch (d.type) {
    case 'trendline': {
      line(ctx, x1, y1, x2, y2);
      if (selected) { handle(ctx, x1, y1, d.color); handle(ctx, x2, y2, d.color); }
      break;
    }
    case 'hray': {
      line(ctx, x1, y1, W, y1);
      label(ctx, fmt(d.points[0].price, c.precision), x1 + 4, y1 - 10, hexToRgba(d.color, 0.85), '#fff', 'left');
      if (selected) handle(ctx, x1, y1, d.color);
      break;
    }
    case 'hline': {
      line(ctx, 0, y1, W, y1);
      if (selected) handle(ctx, Math.min(Math.max(x1, 10), W - 10), y1, d.color);
      break;
    }
    case 'rect': {
      ctx.fillStyle = d.fillColor;
      ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      if (selected) {
        handle(ctx, x1, y1, d.color); handle(ctx, x2, y2, d.color);
      }
      break;
    }
    case 'fib': {
      const pA = d.points[0].price;
      const pB = (d.points[1] ?? d.points[0]).price;
      const left = Math.min(x1, x2);
      const right = Math.max(x1, x2);
      let prevY: number | null = null;
      FIB_LEVELS.forEach((lvl, i) => {
        const price = pB + (pA - pB) * lvl;
        const y = c.priceToY(price);
        if (y === null) return;
        if (prevY !== null) {
          ctx.fillStyle = hexToRgba(FIB_COLORS[i], 0.08);
          ctx.fillRect(left, Math.min(prevY, y), right - left, Math.abs(y - prevY));
        }
        ctx.strokeStyle = FIB_COLORS[i];
        ctx.lineWidth = 1;
        line(ctx, left, y, right, y);
        ctx.font = '11px sans-serif';
        ctx.fillStyle = FIB_COLORS[i];
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${lvl} (${fmt(price, c.precision)})`, left - 4, y + 5);
        prevY = y;
      });
      ctx.strokeStyle = hexToRgba(d.color, 0.6);
      ctx.setLineDash([4, 4]);
      line(ctx, x1, y1, x2, y2);
      ctx.setLineDash([]);
      if (selected) { handle(ctx, x1, y1, d.color); handle(ctx, x2, y2, d.color); }
      break;
    }
    case 'long':
    case 'short': {
      const entry = d.points[0].price;
      const stop = d.stop ?? entry;
      const target = d.target ?? entry;
      const ys = c.priceToY(stop);
      const yt = c.priceToY(target);
      if (ys === null || yt === null) break;
      const left = Math.min(x1, x2);
      const right = Math.max(x1, x2, left + 10);
      ctx.fillStyle = 'rgba(8,153,129,0.22)';
      ctx.fillRect(left, Math.min(y1, yt), right - left, Math.abs(yt - y1));
      ctx.fillStyle = 'rgba(242,54,69,0.22)';
      ctx.fillRect(left, Math.min(y1, ys), right - left, Math.abs(ys - y1));
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#787b86';
      line(ctx, left, y1, right, y1);
      ctx.strokeStyle = '#089981';
      line(ctx, left, yt, right, yt);
      ctx.strokeStyle = '#f23645';
      line(ctx, left, ys, right, ys);
      const risk = Math.abs(entry - stop);
      const reward = Math.abs(target - entry);
      const rr = risk > 0 ? reward / risk : 0;
      const pct = (v: number) => ((Math.abs(v - entry) / entry) * 100).toFixed(2);
      const cx = (left + right) / 2;
      label(ctx, `Objetivo: ${fmt(target, c.precision)} (${pct(target)}%)`, cx, yt + (yt < y1 ? -12 : 12), '#089981');
      label(ctx, `Stop: ${fmt(stop, c.precision)} (${pct(stop)}%)`, cx, ys + (ys > y1 ? 12 : -12), '#f23645');
      label(ctx, `${d.type === 'long' ? 'Largo' : 'Corto'} ${fmt(entry, c.precision)}\nR:R ${rr.toFixed(2)}`, cx, y1, 'rgba(42,46,57,0.92)');
      if (selected) {
        handle(ctx, x1, y1, '#787b86');
        handle(ctx, right, y1, '#787b86');
        handle(ctx, left, yt, '#089981');
        handle(ctx, left, ys, '#f23645');
      }
      break;
    }
    case 'ruler': {
      const up = y2 <= y1;
      const col = up ? '#3b82f6' : '#f23645';
      ctx.fillStyle = hexToRgba(col, 0.15);
      ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      line(ctx, mx, y1, mx, y2);
      line(ctx, x1, my, x2, my);
      const a = d.points[0];
      const b = d.points[1] ?? a;
      const diff = b.price - a.price;
      const pct = a.price ? (diff / a.price) * 100 : 0;
      const la = c.timeToLogical(a.time) ?? 0;
      const lb = c.timeToLogical(b.time) ?? 0;
      const bars = Math.round(lb - la);
      const secs = Math.abs(b.time - a.time);
      label(
        ctx,
        `${diff >= 0 ? '+' : ''}${fmt(diff, c.precision)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)\n${bars} velas · ${formatDuration(secs)}`,
        mx,
        up ? Math.min(y1, y2) - 22 : Math.max(y1, y2) + 22,
        col,
      );
      if (selected) { handle(ctx, x1, y1, col); handle(ctx, x2, y2, col); }
      break;
    }
  }
  ctx.restore();
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Tolerancia extra para dedos (pantallas táctiles) */
let SLOP = 0;
export function setHitSlop(v: number) {
  SLOP = v;
}

const near = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by) <= HANDLE_R + 3 + SLOP;

export function hitTest(d: Drawing, x: number, y: number, c: CoordConverter): HitPart | null {
  const p = pts(d, c);
  if (!p) return null;
  const { x1, y1, x2, y2 } = p;
  const W = c.width();
  const T = 6 + SLOP;
  switch (d.type) {
    case 'trendline':
    case 'fib':
    case 'ruler':
    case 'rect': {
      if (near(x, y, x1, y1)) return 'p0';
      if (near(x, y, x2, y2)) return 'p1';
      if (d.type === 'trendline') return distToSegment(x, y, x1, y1, x2, y2) < T ? 'body' : null;
      const l = Math.min(x1, x2), r = Math.max(x1, x2), t = Math.min(y1, y2), b = Math.max(y1, y2);
      if (d.type === 'fib') {
        const pA = d.points[0].price;
        const pB = (d.points[1] ?? d.points[0]).price;
        const onLevel = FIB_LEVELS.some((lvl) => {
          const yy = c.priceToY(pB + (pA - pB) * lvl);
          return yy !== null && Math.abs(yy - y) < T && x >= l && x <= r;
        });
        return onLevel ? 'body' : null;
      }
      return x >= l - T && x <= r + T && y >= t - T && y <= b + T ? 'body' : null;
    }
    case 'hray':
      if (near(x, y, x1, y1)) return 'p0';
      return x >= x1 - T && x <= W && Math.abs(y - y1) < T ? 'body' : null;
    case 'hline':
      return Math.abs(y - y1) < T ? 'body' : null;
    case 'long':
    case 'short': {
      const ys = c.priceToY(d.stop ?? d.points[0].price);
      const yt = c.priceToY(d.target ?? d.points[0].price);
      if (ys === null || yt === null) return null;
      const left = Math.min(x1, x2);
      const right = Math.max(x1, x2, left + 10);
      if (near(x, y, x1, y1)) return 'p0';
      if (near(x, y, right, y1)) return 'p1';
      if (near(x, y, left, yt) || (Math.abs(y - yt) < 4 && x >= left && x <= right)) return 'target';
      if (near(x, y, left, ys) || (Math.abs(y - ys) < 4 && x >= left && x <= right)) return 'stop';
      const top = Math.min(ys, yt), bot = Math.max(ys, yt);
      return x >= left && x <= right && y >= top && y <= bot ? 'body' : null;
    }
  }
  return null;
}
