import type { UserScript } from '@/types';
import { XAU_EMA_RSI_ADX } from './myIndicators/xauEmaRsiAdx';
import { XAU_USTS_LITE } from './myIndicators/xauUstsLite';
import { XAU_MEAN_REVERSION, XAU_SESSION_BREAKOUT, XAU_TREND_PULLBACK } from './myIndicators/strategies';

/**
 * Indicadores integrados de un clic. Son scripts normales de Atalaya (mismo motor,
 * mismo aislamiento), de sólo lectura y siempre en su última versión. Desde el
 * editor se pueden duplicar para modificarlos.
 */
const SMA = `// Media móvil simple
const len = input('Longitud', 20);
plot(ta.sma(close, len), { title: 'SMA', color: '#f59e0b', lineWidth: 2 });
`;

const EMA = `// Media móvil exponencial
const len = input('Longitud', 50);
plot(ta.ema(close, len), { title: 'EMA', color: '#3b82f6', lineWidth: 2 });
`;

const VWAP = `// VWAP de sesión (se reinicia cada día UTC) con bandas de desviación
const showBands = input('Bandas', true);
const mult = input('Multiplicador bandas', 1);

const vwap = new Array(bar_count).fill(null);
const up = new Array(bar_count).fill(null);
const dn = new Array(bar_count).fill(null);
let pv = 0, vv = 0, pv2 = 0, day = -1;
for (let i = 0; i < bar_count; i++) {
  const d = Math.floor(time[i] / 86400);
  if (d !== day) { day = d; pv = 0; vv = 0; pv2 = 0; }
  const tp = hlc3[i];
  const v = volume[i] || 1;
  pv += tp * v; vv += v; pv2 += tp * tp * v;
  const m = pv / vv;
  vwap[i] = m;
  const sd = Math.sqrt(Math.max(0, pv2 / vv - m * m));
  up[i] = m + mult * sd;
  dn[i] = m - mult * sd;
}
plot(vwap, { title: 'VWAP', color: '#e91e63', lineWidth: 2 });
if (showBands) {
  plot(up, { title: 'Banda sup.', color: '#e91e63', lineWidth: 1, style: 'dotted' });
  plot(dn, { title: 'Banda inf.', color: '#e91e63', lineWidth: 1, style: 'dotted' });
}
`;

const BOLLINGER = `// Bandas de Bollinger
const len = input('Longitud', 20);
const mult = input('Desviaciones', 2);
const b = ta.bb(close, len, mult);
plot(b.middle, { title: 'Media', color: '#f59e0b', lineWidth: 1 });
plot(b.upper, { title: 'Superior', color: '#3b82f6', lineWidth: 1 });
plot(b.lower, { title: 'Inferior', color: '#3b82f6', lineWidth: 1 });
`;

const MACD = `// MACD (12, 26, 9) con histograma coloreado
const fast = input('Rápida', 12);
const slow = input('Lenta', 26);
const sig = input('Señal', 9);
const m = ta.macd(close, fast, slow, sig);
const colors = m.hist.map((h, i) => {
  if (h === null) return null;
  const prev = i > 0 ? m.hist[i - 1] : null;
  const rising = prev === null || h >= prev;
  return h >= 0 ? (rising ? '#22ab94' : '#ace5dc') : (rising ? '#fccbcd' : '#f7525f');
});
histogram(m.hist, { title: 'Histograma', pane: 'macd', color: '#22ab94', colors });
plot(m.macd, { title: 'MACD', pane: 'macd', color: '#3b82f6', lineWidth: 2 });
plot(m.signal, { title: 'Señal', pane: 'macd', color: '#ff9800', lineWidth: 2 });
hline(0, { pane: 'macd', color: '#787b86', style: 'dotted' });
`;

const RSI = `// RSI
const len = input('Longitud', 14);
const ob = input('Sobrecompra', 70);
const os = input('Sobreventa', 30);
plot(ta.rsi(close, len), { title: 'RSI', pane: 'rsi', color: '#7e57c2', lineWidth: 2 });
hline(ob, { pane: 'rsi', color: '#787b86', style: 'dashed' });
hline(50, { pane: 'rsi', color: '#787b86', style: 'dotted' });
hline(os, { pane: 'rsi', color: '#787b86', style: 'dashed' });
`;

const STOCH = `// Estocástico (%K, %D)
const kLen = input('%K longitud', 14);
const kSmooth = input('%K suavizado', 3);
const dLen = input('%D longitud', 3);
const hh = ta.highest(high, kLen);
const ll = ta.lowest(low, kLen);
const raw = close.map((c, i) => (hh[i] === null || ll[i] === null || hh[i] === ll[i] ? null : (100 * (c - ll[i])) / (hh[i] - ll[i])));
const k = ta.sma(raw, kSmooth);
const d = ta.sma(k, dLen);
plot(k, { title: '%K', pane: 'stoch', color: '#3b82f6', lineWidth: 2 });
plot(d, { title: '%D', pane: 'stoch', color: '#ff9800', lineWidth: 2 });
hline(80, { pane: 'stoch', color: '#787b86', style: 'dashed' });
hline(20, { pane: 'stoch', color: '#787b86', style: 'dashed' });
`;

const ATR = `// ATR (rango verdadero medio)
const len = input('Longitud', 14);
plot(ta.atr(len), { title: 'ATR', pane: 'atr', color: '#ef5350', lineWidth: 2 });
`;

const SUPERTREND = `// Supertrend con señales de cambio de tendencia
const len = input('Periodo ATR', 10);
const mult = input('Multiplicador', 3);
const signals = input('Señales', true);
const atr = ta.atr(len);
const st = new Array(bar_count).fill(null);
const colors = new Array(bar_count).fill(null);
let upper = null, lower = null, dir = 1;
for (let i = 0; i < bar_count; i++) {
  if (atr[i] === null) continue;
  const bu = hl2[i] + mult * atr[i];
  const bl = hl2[i] - mult * atr[i];
  upper = upper === null || bu < upper || close[i - 1] > upper ? bu : upper;
  lower = lower === null || bl > lower || close[i - 1] < lower ? bl : lower;
  const prevDir = dir;
  if (dir === 1 && close[i] < lower) dir = -1;
  else if (dir === -1 && close[i] > upper) dir = 1;
  st[i] = dir === 1 ? lower : upper;
  colors[i] = dir === 1 ? '#22ab94' : '#f7525f';
  if (dir !== prevDir) {
    st[i] = null; // corta la línea en el cambio de tendencia
    if (signals) dir === 1 ? buy(i, 'ST') : sell(i, 'ST');
  }
}
plot(st, { title: 'Supertrend', color: '#22ab94', lineWidth: 2, colors });
`;

const VOLUME = `// Volumen con media
const maLen = input('Media', 20);
const colors = close.map((c, i) => (c >= open[i] ? 'rgba(34,171,148,0.55)' : 'rgba(247,82,95,0.55)'));
histogram(volume, { title: 'Volumen', pane: 'vol', color: '#22ab94', colors });
plot(ta.sma(volume, maLen), { title: 'Media', pane: 'vol', color: '#f59e0b', lineWidth: 1 });
`;

const VOLUME_PROFILE = `// Perfil de volumen de las últimas N velas, anclado a la derecha (POC y área de valor del 70 %)
const bars = input('Velas', 300);
const rows = input('Filas', 30);
const widthPct = input('Ancho (% de las velas)', 25);
const va = input('Área de valor %', 70);

const start = Math.max(0, bar_count - bars);
let hi = -Infinity, lo = Infinity;
for (let i = start; i < bar_count; i++) { hi = Math.max(hi, high[i]); lo = Math.min(lo, low[i]); }
const step = (hi - lo) / rows;
if (step > 0) {
  const vol = new Array(rows).fill(0);
  for (let i = start; i < bar_count; i++) {
    // repartimos el volumen de la vela entre las filas que toca
    const a = Math.max(0, Math.floor((low[i] - lo) / step));
    const b = Math.min(rows - 1, Math.floor((high[i] - lo) / step));
    const share = (volume[i] || 1) / (b - a + 1);
    for (let r = a; r <= b; r++) vol[r] += share;
  }
  const total = vol.reduce((s, v) => s + v, 0);
  const max = Math.max(...vol);
  const poc = vol.indexOf(max);
  // área de valor: expandimos desde el POC hacia la fila de más volumen
  let inVa = vol[poc], loR = poc, hiR = poc;
  while (inVa < (total * va) / 100 && (loR > 0 || hiR < rows - 1)) {
    const below = loR > 0 ? vol[loR - 1] : -1;
    const above = hiR < rows - 1 ? vol[hiR + 1] : -1;
    if (above >= below) inVa += vol[++hiR]; else inVa += vol[--loR];
  }
  const span = Math.max(1, Math.round(((bar_count - start) * widthPct) / 100));
  for (let r = 0; r < rows; r++) {
    if (!vol[r]) continue;
    const w = Math.max(1, Math.round((vol[r] / max) * span));
    const isVa = r >= loR && r <= hiR;
    const isPoc = r === poc;
    box({
      from: bar_count - 1 - w, to: bar_count - 1,
      top: lo + (r + 1) * step - step * 0.08, bottom: lo + r * step + step * 0.08,
      color: 'rgba(0,0,0,0)',
      fill: isPoc ? 'rgba(245,179,1,0.55)' : isVa ? 'rgba(59,130,246,0.35)' : 'rgba(120,123,134,0.22)',
    });
  }
  const pocPrice = lo + (poc + 0.5) * step;
  const line = new Array(bar_count).fill(null);
  for (let i = start; i < bar_count; i++) line[i] = pocPrice;
  plot(line, { title: 'POC', color: '#f5b301', lineWidth: 1, style: 'dashed' });
}
`;

const DONCHIAN = `// Canal de Donchian
const len = input('Longitud', 20);
const up = ta.highest(high, len);
const dn = ta.lowest(low, len);
plot(up, { title: 'Superior', color: '#22ab94', lineWidth: 1 });
plot(dn, { title: 'Inferior', color: '#f7525f', lineWidth: 1 });
plot(up.map((u, i) => (u === null || dn[i] === null ? null : (u + dn[i]) / 2)), { title: 'Media', color: '#787b86', lineWidth: 1, style: 'dotted' });
`;

const b = (id: string, name: string, category: string, description: string, code: string): UserScript => ({
  id: `ind-${id}`, name, code, updatedAt: 0, builtin: true, category, description,
});

export const BUILTIN_SCRIPTS: UserScript[] = [
  // Indicadores propios de Rubén, portados de TradingView (Pine Script v6)
  b('xau-ema-rsi-adx', 'XAUUSD EMA RSI ADX', 'Mis indicadores', 'Pullback a la EMA 20 con RSI, ADX, gestión ATR, panel y avisos', XAU_EMA_RSI_ADX),
  b('xau-usts-lite', 'XAUUSD Smart Trading System PRO LITE', 'Mis indicadores', 'Confluencias SMC/ICT, 8 estrategias, zonas, SL/TP, dashboard y avisos', XAU_USTS_LITE),
  // Estrategias para el apartado Resultados (SL/TP, variantes optimizables)
  b('xau-london-breakout', 'XAUUSD Ruptura de Londres', 'Mis indicadores', 'Rango de Asia y ruptura en la apertura de Londres, con SL/TP y panel', XAU_SESSION_BREAKOUT),
  b('xau-trend-pullback', 'XAUUSD Pullback de tendencia', 'Mis indicadores', 'EMA 50/200 a favor, retroceso a la EMA 21 y giro del RSI, con SL/TP y panel', XAU_TREND_PULLBACK),
  b('xau-mean-reversion', 'XAUUSD Reversión a la media', 'Mis indicadores', 'Vuelta dentro de Bollinger en mercado lateral hacia la banda media, con SL/TP', XAU_MEAN_REVERSION),
  b('sma', 'Media móvil simple (SMA)', 'Tendencia', 'Promedio de los últimos N cierres', SMA),
  b('ema', 'Media móvil exponencial (EMA)', 'Tendencia', 'Media que pondera más las velas recientes', EMA),
  b('vwap', 'VWAP', 'Tendencia', 'Precio medio ponderado por volumen de la sesión, con bandas', VWAP),
  b('supertrend', 'Supertrend', 'Tendencia', 'Seguidor de tendencia por ATR con señales', SUPERTREND),
  b('bb', 'Bandas de Bollinger', 'Volatilidad', 'Media ± desviaciones típicas', BOLLINGER),
  b('donchian', 'Canal de Donchian', 'Volatilidad', 'Máximo y mínimo de N velas', DONCHIAN),
  b('atr', 'ATR', 'Volatilidad', 'Rango verdadero medio, en panel inferior', ATR),
  b('macd', 'MACD', 'Momento', 'MACD, señal e histograma en panel inferior', MACD),
  b('rsi', 'RSI', 'Momento', 'Índice de fuerza relativa, en panel inferior', RSI),
  b('stoch', 'Estocástico', 'Momento', '%K y %D en panel inferior', STOCH),
  b('volume', 'Volumen', 'Volumen', 'Volumen por vela con media, en panel inferior', VOLUME),
  b('vprofile', 'Perfil de volumen', 'Volumen', 'Volumen por precio de las últimas N velas, POC y área de valor', VOLUME_PROFILE),
];

export const isBuiltin = (id: string) => id.startsWith('ind-');
