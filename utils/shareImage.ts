import type { IChartApi } from 'lightweight-charts';
import type { Candle, ChartSettings } from '@/types';
import { BRAND, LOGO_PATHS } from '@/config/brand';
import { formatPrice } from './format';

export type ShareFormat = 'square' | 'portrait' | 'story' | 'wide';

export const SHARE_FORMATS: Record<ShareFormat, { w: number; h: number; label: string; hint: string }> = {
  square: { w: 1080, h: 1080, label: 'Cuadrado', hint: 'Instagram, X' },
  portrait: { w: 1080, h: 1350, label: 'Vertical', hint: 'Instagram 4:5' },
  story: { w: 1080, h: 1920, label: 'Historia', hint: 'Stories 9:16' },
  wide: { w: 1600, h: 900, label: 'Horizontal', hint: 'X, Telegram' },
};

export interface ShareInfo {
  symbol: string;
  name: string;
  timeframe: string;
  candles: Candle[];
  precision: number;
  tfSec: number;
  indicators: string[];
  caption: string;
  /** la fuente no respondía y el gráfico muestra datos simulados */
  simulated?: boolean;
}

interface Palette {
  bgTop: string;
  bgBottom: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  up: string;
  down: string;
  font: string;
}

function palette(s: ChartSettings): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fb: string) => css.getPropertyValue(name).trim() || fb;
  return {
    bgTop: s.bgMode === 'gradient' ? s.bgTopColor : s.bgColor,
    bgBottom: s.bgMode === 'gradient' ? s.bgBottomColor : s.bgColor,
    text: v('--text', '#d6d8de'),
    muted: v('--muted', '#6b7080'),
    border: v('--border', '#1b1e25'),
    accent: v('--accent', BRAND.colors.accent),
    up: s.upColor,
    down: s.downColor,
    font: getComputedStyle(document.body).fontFamily || 'sans-serif',
  };
}

/**
 * Captura el gráfico con el tamaño justo para la imagen: lo redimensiona un instante (sin que llegue a
 * pintarse en pantalla), hace la captura con dibujos e indicadores y lo devuelve a su tamaño.
 */
export function captureChartAt(chart: IChartApi, width: number, height: number): HTMLCanvasElement {
  const el = chart.chartElement().parentElement as HTMLElement | null;
  const origW = el?.clientWidth ?? 0;
  const origH = el?.clientHeight ?? 0;
  const style = el ? { w: el.style.width, h: el.style.height } : null;
  // la escala hace que textos y velas se vean a un tamaño cómodo en el móvil, sea cual sea la pantalla de origen
  const k = Math.min(2.2, Math.max(1.4, window.devicePixelRatio || 1));
  const cssW = Math.round(width / k);
  const cssH = Math.round(height / k);
  try {
    chart.applyOptions({ autoSize: false });
    chart.resize(cssW, cssH, true);
    return chart.takeScreenshot(true, false);
  } finally {
    if (origW && origH) chart.resize(origW, origH, true);
    if (el && style) {
      el.style.width = style.w;
      el.style.height = style.h;
    }
    chart.applyOptions({ autoSize: true });
  }
}

function changeRef(candles: Candle[], tfSec: number): { pct: number; label: string } | null {
  const last = candles[candles.length - 1];
  if (!last) return null;
  if (tfSec >= 86400) {
    const prev = candles[candles.length - 2];
    return prev ? { pct: ((last.close - prev.close) / prev.close) * 100, label: 'vela anterior' } : null;
  }
  const from = last.time - 86400;
  const first = candles.find((c) => c.time >= from) ?? candles[0];
  return { pct: ((last.close - first.open) / first.open) * 100, label: '24 h' };
}

function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ink: string, accent: string) {
  const s = size / 512;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 48;
  ctx.beginPath();
  LOGO_PATHS.peak.split(' ').forEach((p, i) => {
    const [px, py] = p.split(',').map(Number);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 36;
  ctx.beginPath();
  ctx.moveTo(LOGO_PATHS.bar.x1, LOGO_PATHS.bar.y1);
  ctx.lineTo(LOGO_PATHS.bar.x2, LOGO_PATHS.bar.y2);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(LOGO_PATHS.eye.cx, LOGO_PATHS.eye.cy, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxW || !line) line = next;
    else {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    let l = lines[maxLines - 1];
    while (l.length > 1 && ctx.measureText(`${l}…`).width > maxW) l = l.slice(0, -1);
    lines[maxLines - 1] = `${l.trimEnd()}…`;
  }
  return lines;
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

/** Imagen del análisis con cabecera (símbolo, precio), el gráfico y la marca de Atalaya */
export function renderShareImage(chart: IChartApi, info: ShareInfo, format: ShareFormat, settings: ChartSettings): HTMLCanvasElement {
  const { w: W, h: H } = SHARE_FORMATS[format];
  const p = palette(settings);
  const u = W / 1080; // unidad: todo se diseñó a 1080 px de ancho
  const pad = Math.round(56 * u);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const font = (size: number, weight = 400) => `${weight} ${Math.round(size * u)}px ${p.font}`;

  // fondo
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.bgTop);
  g.addColorStop(1, p.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // ── cabecera ──
  const last = info.candles[info.candles.length - 1];
  const ch = changeRef(info.candles, info.tfSec);
  let y = pad;
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.text;
  ctx.font = font(54, 700);
  ctx.fillText(info.symbol, pad, y);
  const symW = ctx.measureText(info.symbol).width;
  ctx.font = font(30, 500);
  ctx.fillStyle = p.muted;
  ctx.fillText(info.timeframe, pad + symW + 18 * u, y + 20 * u);

  if (last) {
    ctx.textAlign = 'right';
    ctx.fillStyle = p.text;
    ctx.font = font(48, 600);
    ctx.fillText(formatPrice(last.close, info.precision), W - pad, y + 2 * u);
    if (ch) {
      ctx.font = font(28, 500);
      ctx.fillStyle = ch.pct >= 0 ? p.up : p.down;
      ctx.fillText(`${ch.pct >= 0 ? '+' : ''}${ch.pct.toFixed(2)}% · ${ch.label}`, W - pad, y + 62 * u);
    }
    ctx.textAlign = 'left';
  }
  y += 66 * u;
  ctx.font = font(28);
  ctx.fillStyle = p.muted;
  ctx.fillText(fit(ctx, info.simulated ? `${info.name} · datos simulados` : info.name, W * 0.55 - pad), pad, y);
  y += 46 * u;

  if (info.indicators.length) {
    ctx.font = font(24, 500);
    let x = pad;
    const chipH = 40 * u;
    for (const name of info.indicators.slice(0, 6)) {
      const label = fit(ctx, name, W * 0.42);
      const cw = ctx.measureText(label).width + 28 * u;
      if (x + cw > W - pad) break;
      ctx.fillStyle = p.border;
      ctx.beginPath();
      ctx.roundRect(x, y, cw, chipH, 10 * u);
      ctx.fill();
      ctx.fillStyle = p.text;
      ctx.fillText(label, x + 14 * u, y + 8 * u);
      x += cw + 10 * u;
    }
    y += chipH + 16 * u;
  }

  if (info.caption.trim()) {
    ctx.font = font(34, 500);
    ctx.fillStyle = p.text;
    const lines = wrap(ctx, info.caption, W - pad * 2, format === 'wide' ? 2 : 3);
    y += 8 * u;
    for (const l of lines) {
      ctx.fillText(l, pad, y);
      y += 46 * u;
    }
    y += 6 * u;
  }
  y += 8 * u;

  // ── gráfico ──
  const footerH = 128 * u;
  const chartX = Math.round(pad * 0.5);
  const chartY = Math.round(y);
  const chartW = W - chartX * 2;
  const chartH = Math.max(200, Math.round(H - footerH - chartY));
  const shot = captureChartAt(chart, chartW, chartH);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(chartX, chartY, chartW, chartH, 18 * u);
  ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(shot, chartX, chartY, chartW, chartH);
  ctx.restore();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.beginPath();
  ctx.roundRect(chartX, chartY, chartW, chartH, 18 * u);
  ctx.stroke();

  // ── pie con la marca ──
  const fy = H - footerH + 30 * u;
  const logo = 52 * u;
  drawLogo(ctx, pad, fy, logo, p.text, p.accent);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = p.text;
  ctx.font = font(36, 700);
  ctx.fillText('atalaya', pad + logo + 14 * u, fy + logo / 2);
  ctx.textAlign = 'right';
  ctx.font = font(28, 500);
  ctx.fillStyle = p.accent;
  ctx.fillText(BRAND.siteHost, W - pad, fy + logo / 2 - 14 * u);
  ctx.font = font(20);
  ctx.fillStyle = p.muted;
  const when = new Date().toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  ctx.fillText(`${when} · No es asesoramiento financiero`, W - pad, fy + logo / 2 + 20 * u);
  ctx.textAlign = 'left';

  return canvas;
}

export const canvasToBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo crear la imagen'))), 'image/png'));
