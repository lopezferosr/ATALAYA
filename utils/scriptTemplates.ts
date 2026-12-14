import type { UserScript } from '@/types';

export const API_REFERENCE = `// ── API disponible en tus scripts ──────────────────────────────
// Datos:   candles[], time[], open[], high[], low[], close[], volume[], hl2[], hlc3[], bar_count
// Inputs:  input('Nombre', valorPorDefecto, { group, options:[…], min, max, step, inline, tooltip, type:'color'|'session'|'time'|'int' })
// Salida:  plot(valores, { title, color, lineWidth, type:'line'|'histogram'|'area', pane:'main'|'mi_panel', style:'solid'|'dotted'|'dashed', colors })
//          histogram(valores, opts)            hline(precio, { pane, color, style, title })
//          buy(i, texto?, color?)  sell(i, texto?, color?)
//          marker(i, { position:'above'|'below'|'in', shape:'arrowUp'|'arrowDown'|'circle'|'square', color, text })
//          box({ from: i0, to: i1, top, bottom, color, fill, label, extend })
// Probador: strategy.entry(i, 'long'|'short', { sl, tp, price, nextOpen, comment })
//          strategy.close(i, { price, fraction: 0.5, comment })  (sin fraction cierra todo; buy/sell también sirven)
// TA:      ta.sma ta.ema ta.rma ta.wma ta.stdev ta.highest ta.lowest ta.change ta.rsi ta.atr ta.tr
//          ta.macd ta.bb ta.vwap ta.dmi → {plus,minus,adx}  ta.supertrend → {value,direction}
//          ta.pivothigh ta.pivotlow ta.barssince ta.valuewhen ta.stoch ta.percentile_linear_interpolation
//          ta.crossover(a,b,i) ta.crossunder(a,b,i)  (sin i devuelven un array de booleanos)
// Estilo Pine (para portar indicadores de TradingView):
//          request.security('4h', (h) => [h.close, h.ta.ema(h.close, 200)])  → series de otra temporalidad,
//            alineadas con la vela CERRADA anterior (sin repintado). Admite '15','60','240','D','W' o '15m','4h','1D'.
//          label.new({ x: i, y, text, style:'up'|'down'|'left'|'right'|'center', color, textColor, size, align })
//          line.new({ x1, y1, x2, y2, color, width, style, extend:'right' })   box.new({ left, top, right, bottom, bgColor, borderColor, text, … })
//            devuelven un objeto que se puede modificar (l.x2 = i, b.right = i) o borrar (l.delete())
//          table.new('top_right', { bgColor }).cell(col, fila, texto, { color, size, align })
//          bgcolor(colores[])   alert(mensaje, { index: i, freq:'bar'|'close' })   alertcondition(título, bools[], mensaje)
//          session(i, '0800-1700', 'America/New_York')  formatTime(t, 'dd/MM HH:mm', tz)  fmt(x, '#.00')
//          color.new(color.red, 80)  shift(serie, k)  barstate.isconfirmed(i)  syminfo.ticker  timeframe.period
//          persist: objeto que se conserva entre ejecuciones en el gráfico en vivo (p. ej. señales ya dadas,
//            para que no cambien al llegar velas nuevas). Es null en el replay y en el probador.
// Otros:   na(v), nz(v, d), log(...) / console.log(...)
// pane distinto de 'main' crea un panel inferior separado (mismo nombre = mismo panel).
`;

const EMA_CROSS = `// Doble EMA con señales de cruce Buy / Sell
const fastLen = input('EMA rápida', 9);
const slowLen = input('EMA lenta', 21);

const fast = ta.ema(close, fastLen);
const slow = ta.ema(close, slowLen);

plot(fast, { title: 'EMA rápida', color: '#3b82f6', lineWidth: 2 });
plot(slow, { title: 'EMA lenta', color: '#ff9800', lineWidth: 2 });

for (let i = 1; i < bar_count; i++) {
  if (ta.crossover(fast, slow, i)) buy(i, 'BUY');
  if (ta.crossunder(fast, slow, i)) sell(i, 'SELL');
}
`;

const SESSION_RANGE = `// Rango Máximo / Mínimo de sesión por bloques de N horas
const hours = input('Horas por bloque', 6);
const maxBlocks = input('Bloques visibles', 40);
const project = input('Proyectar rango anterior', true);

const block = hours * 3600;
const blocks = [];
let start = 0;
for (let i = 1; i <= bar_count; i++) {
  const ended = i === bar_count || Math.floor(time[i] / block) !== Math.floor(time[start] / block);
  if (!ended) continue;
  let hi = -Infinity, lo = Infinity;
  for (let j = start; j < i; j++) { hi = Math.max(hi, high[j]); lo = Math.min(lo, low[j]); }
  blocks.push({ from: start, to: i - 1, hi, lo });
  start = i;
}

blocks.slice(-maxBlocks).forEach((b, k, arr) => {
  const last = k === arr.length - 1;
  box({
    from: b.from, to: b.to, top: b.hi, bottom: b.lo,
    color: last ? '#ffb74d' : '#5d6b8a',
    fill: last ? 'rgba(255,183,77,0.10)' : 'rgba(93,107,138,0.08)',
    label: hours + 'h',
    extend: last,
  });
});

// Niveles dinámicos: máximo y mínimo del bloque anterior proyectados en el bloque actual
if (project) {
  const prevHi = new Array(bar_count).fill(null);
  const prevLo = new Array(bar_count).fill(null);
  for (let k = 1; k < blocks.length; k++) {
    for (let j = blocks[k].from; j <= blocks[k].to; j++) {
      prevHi[j] = blocks[k - 1].hi;
      prevLo[j] = blocks[k - 1].lo;
    }
  }
  plot(prevHi, { title: 'Máx. anterior', color: '#26a69a', lineWidth: 1, style: 'dashed' });
  plot(prevLo, { title: 'Mín. anterior', color: '#ef5350', lineWidth: 1, style: 'dashed' });
}
`;

const RSI = `// RSI con niveles de sobrecompra / sobreventa
const len = input('Longitud', 14);
const ob = input('Sobrecompra', 70);
const os = input('Sobreventa', 30);

const r = ta.rsi(close, len);
plot(r, { title: 'RSI', color: '#7e57c2', lineWidth: 2, pane: 'rsi' });
hline(ob, { pane: 'rsi', color: '#ef5350', style: 'dashed', title: 'Sobrecompra' });
hline(50, { pane: 'rsi', color: '#787b86', style: 'dotted' });
hline(os, { pane: 'rsi', color: '#26a69a', style: 'dashed', title: 'Sobreventa' });

// Señales cuando el RSI sale de las zonas extremas
for (let i = 1; i < bar_count; i++) {
  if (ta.crossover(r, os, i)) buy(i, 'RSI↑');
  if (ta.crossunder(r, ob, i)) sell(i, 'RSI↓');
}
`;

export const TEMPLATE_SCRIPTS: UserScript[] = [
  { id: 'tpl-ema-cross', name: 'Doble EMA (cruce Buy/Sell)', code: EMA_CROSS, updatedAt: 0, template: true },
  { id: 'tpl-session-range', name: 'Rango Máx/Mín sesión 6h', code: SESSION_RANGE, updatedAt: 0, template: true },
  { id: 'tpl-rsi', name: 'RSI sobrecompra/sobreventa', code: RSI, updatedAt: 0, template: true },
];

export const NEW_SCRIPT_CODE = `// Mi indicador
const len = input('Periodo', 20);
const ma = ta.sma(close, len);
plot(ma, { title: 'SMA', color: '#00bcd4' });
`;
