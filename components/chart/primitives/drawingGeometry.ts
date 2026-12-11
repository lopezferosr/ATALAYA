import type { Drawing } from '@/types';
import { formatDuration } from '@/utils/timeframes';
import { hexToRgba } from '@/utils/format';
import type { CoordConverter } from './types';

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_COLORS = ['#787b86', '#f23645', '#ff9800', '#4caf50', '#089981', '#00bcd4', '#787b86'];
const HANDLE_R = 5;

export const FIBEXT_LEVELS = [0, 0.618, 1, 1.272, 1.618, 2, 2.618];
const FIBEXT_COLORS = ['#787b86', '#f23645', '#089981', '#00bcd4', '#3b82f6', '#9c27b0', '#ff9800'];

export type HitPart = 'p0' | 'p1' | 'p2' | 'body' | 'stop' | 'target';

/** Puntos que hay que fijar para crear cada herramienta */
export function pointsNeeded(type: Drawing['type']): number {
  if (type === 'hline' || type === 'hray' || type === 'text' || type === 'avwap') return 1;
  if (type === 'fibext') return 3;
  return 2;
}

/** VWAP acumulado desde la vela del ancla */
export function anchoredVwap(d: Drawing, c: CoordConverter): { i0: number; values: number[] } | null {
  const candles = c.candles();
  if (!candles.length) return null;
  const t = d.points[0].time;
  // vela que contiene el ancla (en cualquier temporalidad), como el resto de dibujos
  const l = c.timeToLogical(t);
  if (l === null || l > candles.length - 1) return null;
  const i0 = Math.max(0, Math.min(candles.length - 1, Math.round(l)));
  const values: number[] = [];
  let pv = 0, vv = 0;
  for (let i = i0; i < candles.length; i++) {
    const k = candles[i];
    const v = k.volume || 1;
    pv += ((k.high + k.low + k.close) / 3) * v;
    vv += v;
    values.push(pv / vv);
  }
  return { i0, values };
}

/** Perfil de volumen del rango de tiempo del dibujo */
export function rangeProfile(d: Drawing, c: CoordConverter, rows = 24) {
  const candles = c.candles();
  const a = d.points[0].time;
  const b = (d.points[1] ?? d.points[0]).time;
  const from = Math.min(a, b), to = Math.max(a, b);
  // velas cuyo periodo se solapa con el rango (en temporalidades mayores la primera empieza antes)
  const inRange = candles.filter((k) => k.time + c.interval > from && k.time <= to);
  if (inRange.length === 0) return null;
  let hi = -Infinity, lo = Infinity;
  for (const k of inRange) { hi = Math.max(hi, k.high); lo = Math.min(lo, k.low); }
  const step = (hi - lo) / rows;
  if (!(step > 0)) return null;
  const vol = new Array(rows).fill(0);
  for (const k of inRange) {
    const r0 = Math.max(0, Math.floor((k.low - lo) / step));
    const r1 = Math.min(rows - 1, Math.floor((k.high - lo) / step));
    const share = (k.volume || 1) / (r1 - r0 + 1);
    for (let r = r0; r <= r1; r++) vol[r] += share;
  }
  const total = vol.reduce((x, y) => x + y, 0);
  const max = Math.max(...vol);
  const poc = vol.indexOf(max);
  let inVa = vol[poc], vaLo = poc, vaHi = poc;
  while (inVa < total * 0.7 && (vaLo > 0 || vaHi < rows - 1)) {
    const below = vaLo > 0 ? vol[vaLo - 1] : -1;
    const above = vaHi < rows - 1 ? vol[vaHi + 1] : -1;
    if (above >= below) inVa += vol[++vaHi]; else inVa += vol[--vaLo];
  }
  return { hi, lo, step, vol, max, poc, vaLo, vaHi };
}

function arrowHead(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, size: number) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - size * Math.cos(ang - Math.PI / 7), y2 - size * Math.sin(ang - Math.PI / 7));
  ctx.lineTo(x2 - size * Math.cos(ang + Math.PI / 7), y2 - size * Math.sin(ang + Math.PI / 7));
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill();
}

const TEXT_FONT = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
/** Caja aproximada de una nota de texto (sirve para dibujar y para el hit test) */
function textBox(d: Drawing, x: number, y: number) {
  const lines = (d.text || 'Texto').split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * 7.2 + 14;
  const h = lines.length * 17 + 8;
  return { left: x, top: y - h / 2, w, h, lines };
}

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
    case 'arrow': {
      line(ctx, x1, y1, x2, y2);
      arrowHead(ctx, x1, y1, x2, y2, 8 + d.lineWidth * 2);
      if (selected) { handle(ctx, x1, y1, d.color); handle(ctx, x2, y2, d.color); }
      break;
    }
    case 'channel': {
      const off = (d.points[2]?.price ?? d.points[0].price) - d.points[0].price;
      const y1b = c.priceToY(d.points[0].price + off);
      const y2b = c.priceToY((d.points[1] ?? d.points[0]).price + off);
      if (y1b === null || y2b === null) break;
      ctx.fillStyle = d.fillColor;
      ctx.beginPath();
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2b); ctx.lineTo(x1, y1b);
      ctx.closePath();
      ctx.fill();
      line(ctx, x1, y1, x2, y2);
      line(ctx, x1, y1b, x2, y2b);
      ctx.save();
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = hexToRgba(d.color, 0.6);
      line(ctx, x1, (y1 + y1b) / 2, x2, (y2 + y2b) / 2);
      ctx.restore();
      if (selected) {
        handle(ctx, x1, y1, d.color); handle(ctx, x2, y2, d.color);
        handle(ctx, (x1 + x2) / 2, (y1b + y2b) / 2, d.color);
      }
      break;
    }
    case 'brush': {
      const xy = d.points.map((pt) => [(c.timeToXRaw ?? c.timeToX)(pt.time), c.priceToY(pt.price)] as const).filter((q): q is readonly [number, number] => q[0] !== null && q[1] !== null);
      if (xy.length < 2) break;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xy[0][0], xy[0][1]);
      for (let i = 1; i < xy.length - 1; i++) {
        const mx = (xy[i][0] + xy[i + 1][0]) / 2, my = (xy[i][1] + xy[i + 1][1]) / 2;
        ctx.quadraticCurveTo(xy[i][0], xy[i][1], mx, my);
      }
      ctx.lineTo(xy[xy.length - 1][0], xy[xy.length - 1][1]);
      if (selected) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(d.color, 0.25);
        ctx.lineWidth = d.lineWidth + 6;
        ctx.stroke();
        ctx.restore();
      }
      ctx.stroke();
      break;
    }
    case 'text': {
      const b = textBox(d, x1, y1);
      ctx.fillStyle = hexToRgba(d.color, 0.14);
      ctx.beginPath();
      ctx.roundRect(b.left, b.top, b.w, b.h, 4);
      ctx.fill();
      if (selected) { ctx.lineWidth = 1; ctx.stroke(); }
      ctx.font = TEXT_FONT;
      ctx.fillStyle = d.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      b.lines.forEach((l, i) => ctx.fillText(l, b.left + 7, b.top + 12.5 + i * 17));
      break;
    }
    case 'fibext': {
      const A = d.points[0];
      const B = d.points[1] ?? A;
      const C = d.points[2] ?? B;
      const x3 = c.timeToX(C.time);
      const y3 = c.priceToY(C.price);
      ctx.save();
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = hexToRgba(d.color, 0.7);
      line(ctx, x1, y1, x2, y2);
      if (x3 !== null && y3 !== null) line(ctx, x2, y2, x3, y3);
      ctx.restore();
      if (d.points.length >= 3 && x3 !== null) {
        const left = x3;
        const right = x3 + Math.max(Math.abs(x2 - x1), 80);
        FIBEXT_LEVELS.forEach((lvl, i) => {
          const price = C.price + (B.price - A.price) * lvl;
          const y = c.priceToY(price);
          if (y === null) return;
          ctx.strokeStyle = FIBEXT_COLORS[i];
          ctx.lineWidth = 1;
          line(ctx, left, y, right, y);
          ctx.font = '11px sans-serif';
          ctx.fillStyle = FIBEXT_COLORS[i];
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${lvl} (${fmt(price, c.precision)})`, right + 4, y);
        });
      }
      if (selected) {
        handle(ctx, x1, y1, d.color); handle(ctx, x2, y2, d.color);
        if (x3 !== null && y3 !== null) handle(ctx, x3, y3, d.color);
      }
      break;
    }
    case 'avwap': {
      const r = anchoredVwap(d, c);
      if (!r) break;
      ctx.beginPath();
      let started = false;
      let lastX = 0, lastY = 0, firstX = 0, firstY = 0;
      r.values.forEach((v, k) => {
        const x = c.logicalToX(r.i0 + k);
        const y = c.priceToY(v);
        if (x === null || y === null) return;
        if (!started) { ctx.moveTo(x, y); started = true; firstX = x; firstY = y; } else ctx.lineTo(x, y);
        lastX = x; lastY = y;
      });
      ctx.stroke();
      if (started) {
        label(ctx, `VWAP ${fmt(r.values[r.values.length - 1], c.precision)}`, lastX - 4, lastY - 14, hexToRgba(d.color, 0.9), '#fff', 'right');
        ctx.beginPath();
        ctx.arc(firstX, firstY, 3, 0, Math.PI * 2);
        ctx.fillStyle = d.color;
        ctx.fill();
        if (selected) handle(ctx, firstX, firstY, d.color);
      }
      break;
    }
    case 'vprofile': {
      const pr = rangeProfile(d, c);
      const left = Math.min(x1, x2), right = Math.max(x1, x2);
      if (!pr) {
        ctx.strokeRect(left, Math.min(y1, y2), right - left, Math.abs(y2 - y1));
        break;
      }
      const yTop = c.priceToY(pr.hi), yBot = c.priceToY(pr.lo);
      if (yTop === null || yBot === null) break;
      ctx.fillStyle = hexToRgba(d.color, 0.04);
      ctx.fillRect(left, yTop, right - left, yBot - yTop);
      const maxW = (right - left) * 0.7;
      for (let r = 0; r < pr.vol.length; r++) {
        if (!pr.vol[r]) continue;
        const ya = c.priceToY(pr.lo + (r + 1) * pr.step), yb = c.priceToY(pr.lo + r * pr.step);
        if (ya === null || yb === null) continue;
        const w = (pr.vol[r] / pr.max) * maxW;
        ctx.fillStyle = r === pr.poc ? 'rgba(245,179,1,0.6)' : r >= pr.vaLo && r <= pr.vaHi ? hexToRgba(d.color, 0.4) : 'rgba(120,123,134,0.28)';
        ctx.fillRect(left, ya + 0.5, w, Math.max(1, yb - ya - 1));
      }
      const yPoc = c.priceToY(pr.lo + (pr.poc + 0.5) * pr.step);
      if (yPoc !== null) {
        ctx.strokeStyle = '#f5b301';
        ctx.lineWidth = 1;
        line(ctx, left, yPoc, right, yPoc);
      }
      if (selected) {
        ctx.strokeStyle = hexToRgba(d.color, 0.6);
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(left, yTop, right - left, yBot - yTop);
        ctx.setLineDash([]);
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
    case 'arrow':
      if (near(x, y, x1, y1)) return 'p0';
      if (near(x, y, x2, y2)) return 'p1';
      return distToSegment(x, y, x1, y1, x2, y2) < T ? 'body' : null;
    case 'channel': {
      const off = (d.points[2]?.price ?? d.points[0].price) - d.points[0].price;
      const y1b = c.priceToY(d.points[0].price + off);
      const y2b = c.priceToY((d.points[1] ?? d.points[0]).price + off);
      if (y1b === null || y2b === null) return null;
      if (near(x, y, x1, y1)) return 'p0';
      if (near(x, y, x2, y2)) return 'p1';
      if (near(x, y, (x1 + x2) / 2, (y1b + y2b) / 2)) return 'p2';
      if (distToSegment(x, y, x1, y1, x2, y2) < T || distToSegment(x, y, x1, y1b, x2, y2b) < T) return 'body';
      const l = Math.min(x1, x2), r = Math.max(x1, x2);
      if (x < l || x > r || x2 === x1) return null;
      const f = (x - x1) / (x2 - x1);
      const ya = y1 + f * (y2 - y1), yb = y1b + f * (y2b - y1b);
      return y >= Math.min(ya, yb) && y <= Math.max(ya, yb) ? 'body' : null;
    }
    case 'brush': {
      let prev: [number, number] | null = null;
      for (const pt of d.points) {
        const px = (c.timeToXRaw ?? c.timeToX)(pt.time), py = c.priceToY(pt.price);
        if (px === null || py === null) continue;
        if (prev && distToSegment(x, y, prev[0], prev[1], px, py) < T + d.lineWidth / 2) return 'body';
        prev = [px, py];
      }
      return null;
    }
    case 'text': {
      const b = textBox(d, x1, y1);
      return x >= b.left - SLOP && x <= b.left + b.w + SLOP && y >= b.top - SLOP && y <= b.top + b.h + SLOP ? 'body' : null;
    }
    case 'fibext': {
      if (near(x, y, x1, y1)) return 'p0';
      if (near(x, y, x2, y2)) return 'p1';
      const C = d.points[2];
      if (!C) return null;
      const x3 = c.timeToX(C.time), y3 = c.priceToY(C.price);
      if (x3 === null || y3 === null) return null;
      if (near(x, y, x3, y3)) return 'p2';
      if (distToSegment(x, y, x1, y1, x2, y2) < T || distToSegment(x, y, x2, y2, x3, y3) < T) return 'body';
      const right = x3 + Math.max(Math.abs(x2 - x1), 80);
      const A = d.points[0].price, B = d.points[1].price;
      const onLevel = FIBEXT_LEVELS.some((lvl) => {
        const yy = c.priceToY(C.price + (B - A) * lvl);
        return yy !== null && Math.abs(yy - y) < T && x >= x3 && x <= right;
      });
      return onLevel ? 'body' : null;
    }
    case 'avwap': {
      const r = anchoredVwap(d, c);
      if (!r) return null;
      const x0 = c.logicalToX(r.i0), y0 = c.priceToY(r.values[0]);
      if (x0 !== null && y0 !== null && near(x, y, x0, y0)) return 'p0';
      const t = c.xToTime(x);
      const lg = t === null ? null : c.timeToLogical(t);
      if (lg === null) return null;
      const k = Math.round(lg) - r.i0;
      if (k < 0 || k >= r.values.length) return null;
      const yy = c.priceToY(r.values[k]);
      return yy !== null && Math.abs(yy - y) < T ? 'body' : null;
    }
    case 'vprofile': {
      if (near(x, y, x1, y1)) return 'p0';
      if (near(x, y, x2, y2)) return 'p1';
      const pr = rangeProfile(d, c);
      const l = Math.min(x1, x2), r = Math.max(x1, x2);
      const top = pr ? c.priceToY(pr.hi) : Math.min(y1, y2);
      const bot = pr ? c.priceToY(pr.lo) : Math.max(y1, y2);
      if (top === null || bot === null) return null;
      return x >= l && x <= r && y >= top && y <= bot ? 'body' : null;
    }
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
