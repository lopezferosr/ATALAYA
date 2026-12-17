/**
 * Estrategias nuevas para el oro, pensadas para el apartado «Resultados»:
 * cada una da operaciones con entrada, SL y TP (strategy.entry/close), se dibujan en el gráfico
 * y tienen variantes en variants.ts para que «Mejorar ajustes» las pueda optimizar.
 *
 * Todas comparten el mismo motor (ENGINE): una operación a la vez, señal al cierre de la vela,
 * entrada en la apertura de la siguiente, SL/TP fijos (break even opcional), cierre por hora
 * opcional, filtro de tendencia del marco mayor, sesiones y los «Filtros extra» de Resultados.
 * Cada estrategia solo define sus inputs y `signalAt(i)` → { d: 1 | -1, sl, tp? } o null.
 */

const ENGINE = String.raw`
// ───────────────────────── Motor común: gestión, filtros, dibujo y panel ─────────────────────────
const G_RIE = 'Gestión de la operación';
const rrIn      = input('Objetivo (R = veces el riesgo)', DEF.rr, { min: 0.5, step: 0.25, group: G_RIE });
const beAtR     = input('Break Even al ir ganando (R, 0 = no)', 0, { min: 0, step: 0.25, group: G_RIE });
const minSlAtr  = input('SL mínimo (×ATR)', 0.5, { min: 0, step: 0.1, group: G_RIE });
const maxSlAtr  = input('SL máximo (×ATR, 0 = sin tope)', DEF.maxSl, { min: 0, step: 0.25, group: G_RIE });
const exitHour  = input('Cerrar la operación a esta hora UTC (-1 = no)', DEF.exitHour, { min: -1, max: 23, type: 'int', group: G_RIE });
const spreadPip = input('Spread por operación en el panel (pips)', 3.0, { min: 0, step: 0.5, group: G_RIE });

const G_FLT = 'Filtros';
const htfMode   = input('Tendencia del marco mayor a favor (EMA 200)', DEF.htf, { options: ['Desactivado', 'H1', 'H4', 'D1'], group: G_FLT });
const sessOnly  = input('Solo Londres + Nueva York (07:00-17:00 UTC)', DEF.sess, { group: G_FLT });
const avoidNews = input('Evitar 12:00-14:59 UTC (datos de EE. UU.)', false, { group: G_FLT });

const G_XF = 'Filtros extra (apartado Resultados)';
const xfDir   = input('Dirección de las operaciones', 'Ambas', { options: ['Ambas', 'Solo compras', 'Solo ventas'], group: G_XF });
const xfHours = input('Horas sin operar (UTC, p. ej. 13,14,20)', '', { group: G_XF, tooltip: 'Hora de apertura de la vela de la señal, en UTC (Madrid = UTC+1 en invierno, UTC+2 en verano).' });
const xfDays  = input('Días sin operar (lu,ma,mi,ju,vi)', '', { group: G_XF });

const G_VIS = 'Visual';
const showBoxes = input('Operaciones como cajas (roja = SL, verde = TP)', true, { group: G_VIS });
const showLbls  = input('Etiquetas de entrada y salida', true, { group: G_VIS });
const showPanel = input('Panel de resultados', true, { group: G_VIS });

const xfH = new Set(String(xfHours).split(/[\s,;]+/).filter((x) => x !== '').map(Number).filter((h) => Number.isInteger(h) && h >= 0 && h < 24));
const xfD = new Set(String(xfDays).toLowerCase().split(/[\s,;]+/).map((d) => ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sa'].indexOf(d.slice(0, 2))).filter((d) => d >= 0));
const hourOf = (k) => new Date(time[k] * 1000).getUTCHours();
const filtersOk = (k, d) => {
  if ((xfDir === 'Solo compras' && d === -1) || (xfDir === 'Solo ventas' && d === 1)) return false;
  const dt = new Date(time[k] * 1000);
  const h = dt.getUTCHours();
  if (xfH.has(h) || xfD.has(dt.getUTCDay())) return false;
  if (sessOnly && (h < 7 || h >= 17)) return false;
  if (avoidNews && h >= 12 && h < 15) return false;
  if (htfMode !== 'Desactivado') {
    if (htfC[k] === null || htfE[k] === null) return false;
    if (d === 1 && !(htfC[k] > htfE[k])) return false;
    if (d === -1 && !(htfC[k] < htfE[k])) return false;
  }
  return true;
};
const HTF = { H1: '1h', H4: '4h', D1: '1D' };
const [htfC, htfE] = htfMode === 'Desactivado'
  ? [new Array(bar_count).fill(null), new Array(bar_count).fill(null)]
  : request.security(HTF[htfMode], (h) => [h.close, h.ta.ema(h.close, 200)]);

const tk = String(syminfo.ticker || '').toUpperCase();
const pip = tk.startsWith('XAU') ? 0.1 : tk.startsWith('XAG') ? 0.01 : syminfo.mintick * 10;
const atrE = ta.atr(14);
const f0 = (x) => fmt(x, '#');
const sgn = (x) => (x >= 0 ? '+' : '') + f0(x);

// ── Operaciones congeladas ──
// Cada operación se guarda (persist) al darse la señal con su SL y TP, la entrada en cuanto se
// conoce y la salida al producirse. Las velas cerradas ya calculadas no se recalculan: aunque
// la fuente gratuita del oro mande luego precios algo distintos, lo ya visto no cambia.
// persist es null en el replay, el probador y Resultados (allí se calcula todo de nuevo).
const MEM_V = 1;
const mem = persist;
if (mem && mem.v !== MEM_V) { for (const k of Object.keys(mem)) delete mem[k]; mem.v = MEM_V; mem.tr = []; mem.cov = []; }
if (mem && mem.tr.length > 0) {
  // otra fuente de datos (precios muy distintos): se empieza de cero
  const at = new Map(); for (let k = 0; k < bar_count; k++) at.set(time[k], k);
  let chk = 0, bad = 0;
  for (const g of mem.tr) { const k = at.get(g.t); if (k === undefined) continue; chk++; if (Math.abs(close[k] - g.c) > Math.abs(g.c) * 0.01) bad++; }
  if (chk > 0 && bad * 2 > chk) { mem.tr = []; mem.cov = []; }
}
const recAt = new Map(mem ? mem.tr.map((g) => [g.t, g]) : []);
const cov = mem ? mem.cov : [];
const isFrozen = (t) => {
  let lo = 0, hi = cov.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (t < cov[m][0]) hi = m - 1; else if (t > cov[m][1]) lo = m + 1; else return true; }
  return false;
};

const trades = [];
let cur = null;
const last = bar_count - 1;
for (let i = 1; i < bar_count; i++) {
  const frozen = isFrozen(time[i]);
  const conf = barstate.isconfirmed(i);
  // entrada real: la apertura de la vela siguiente a la señal, guardada la primera vez que se ve
  if (cur && i === cur.ei) {
    if (cur.rec && typeof cur.rec.f === 'number') cur.fill = cur.rec.f;
    else { cur.fill = open[i]; if (cur.rec) cur.rec.f = cur.fill; }
    cur.risk = Math.abs(cur.fill - cur.sl);
  }
  // 1) gestión de la operación abierta en la vela i (entra en la apertura de i)
  if (cur && i >= cur.ei && cur.rec && cur.rec.x && cur.rec.x[0] === time[i]) {
    // salida ya guardada
    const [, px, why] = cur.rec.x;
    cur.xi = i; cur.xp = px; cur.why = why;
    cur.pips = (px - cur.fill) * cur.d / pip - spreadPip;
    strategy.close(i, { price: px, comment: why });
    trades.push(cur);
    cur = null;
    continue;
  }
  if (cur && cur.rec && typeof cur.rec.b === 'number' && time[i] >= cur.rec.b && !cur.be) { cur.be = true; cur.stop = cur.fill; }
  if (cur && i >= cur.ei && !(frozen && cur.rec)) {
    const o = open[i], hi = high[i], lo = low[i], d = cur.d;
    let px = null, why = '';
    // apertura con hueco más allá del SL o del TP
    if (d === 1 ? o <= cur.stop : o >= cur.stop) { px = o; why = cur.be ? 'BE' : 'SL'; }
    else if (d === 1 ? o >= cur.tp : o <= cur.tp) { px = o; why = 'TP'; }
    else if (d === 1 ? lo <= cur.stop : hi >= cur.stop) { px = cur.stop; why = cur.be ? 'BE' : 'SL'; }
    else if (d === 1 ? hi >= cur.tp : lo <= cur.tp) { px = cur.tp; why = 'TP'; }
    else if (exitHour >= 0 && i > cur.ei && hourOf(i) === exitHour && barstate.isconfirmed(i)) { px = close[i]; why = 'Hora'; }
    if (px === null && beAtR > 0 && !cur.be && (d === 1 ? hi >= cur.fill + beAtR * cur.risk : lo <= cur.fill - beAtR * cur.risk)) {
      cur.be = true; cur.stop = cur.fill;
      if (cur.rec && conf) cur.rec.b = time[i];
    }
    if (px !== null && conf) {
      if (cur.rec) cur.rec.x = [time[i], px, why];
      cur.xi = i; cur.xp = px; cur.why = why;
      cur.pips = (px - cur.fill) * d / pip - spreadPip;
      strategy.close(i, { price: px, comment: why });
      trades.push(cur);
      cur = null;
      continue;
    }
  }
  // 2) señal nueva al cierre de la vela i (sin operación abierta)
  if (cur || i >= last || !conf || atrE[i] === null) continue;
  const s0 = signalAt(i);
  const g = frozen ? recAt.get(time[i]) : undefined;
  if (frozen) {
    // vela ya calculada: solo vale la operación guardada (con sus niveles de entonces)
    if (!g) continue;
    strategy.entry(i, g.d === 1 ? 'long' : 'short', { sl: g.sl, tp: g.tp, nextOpen: true, comment: g.d === 1 ? 'Compra' : 'Venta' });
    const fill = typeof g.f === 'number' ? g.f : i + 1 < bar_count ? open[i + 1] : close[i];
    cur = { d: g.d, si: i, ei: i + 1, fill, stop: g.sl, sl: g.sl, tp: g.tp, risk: Math.abs(fill - g.sl), be: false, why: g.why || '', rec: g };
    continue;
  }
  const s = s0;
  if (!s || !filtersOk(i, s.d)) continue;
  const ref = close[i];
  const risk = Math.abs(ref - s.sl);
  if (!(risk > 0) || (s.d === 1 ? s.sl >= ref : s.sl <= ref)) continue;
  if (risk < minSlAtr * atrE[i]) continue;
  if (maxSlAtr > 0 && risk > maxSlAtr * atrE[i]) continue;
  const tp = s.tp !== undefined && s.tp !== null ? s.tp : ref + s.d * rrIn * risk;
  if (s.d === 1 ? tp <= ref : tp >= ref) continue;
  strategy.entry(i, s.d === 1 ? 'long' : 'short', { sl: s.sl, tp, nextOpen: true, comment: s.d === 1 ? 'Compra' : 'Venta' });
  // en la última vela cerrada la entrada es la apertura de la vela siguiente (aún sin precio)
  const fill = i + 1 < bar_count ? open[i + 1] : ref;
  cur = { d: s.d, si: i, ei: i + 1, fill, stop: s.sl, sl: s.sl, tp, risk: Math.abs(fill - s.sl), be: false, why: s.why || '' };
  if (mem) { cur.rec = { t: time[i], c: close[i], d: s.d, sl: s.sl, tp, why: s.why || '' }; mem.tr.push(cur.rec); }
}

// Tramo de velas cerradas ya calculado: en adelante sus operaciones quedan fijas
if (mem && bar_count > 0) {
  const lastConf = barstate.isconfirmed(last) ? last : last - 1;
  const step = timeframe.seconds;
  const segs = mem.cov.filter((s) => s[1] >= time[0]).map((s) => [Math.max(s[0], time[0]), s[1]]);
  for (let i = 0; i <= lastConf; i++) {
    if (i === 0 || time[i] - time[i - 1] > step) segs.push([time[i], time[i]]);
    else segs[segs.length - 1][1] = time[i];
  }
  segs.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const s of segs) {
    const L = merged[merged.length - 1];
    if (L && s[0] <= L[1] + step) L[1] = Math.max(L[1], s[1]);
    else merged.push([s[0], s[1]]);
  }
  mem.cov = merged.slice(-800);
  mem.tr = mem.tr.filter((g) => g.t >= time[0]).slice(-400);
}

// ───────────────────────── Dibujo ─────────────────────────
const drawTrade = (t, open_) => {
  // fija desde la señal: no se alarga al cerrar velas mientras la operación sigue abierta
  const right = open_ ? t.si + 12 : Math.min(t.xi, t.si + 12);
  if (showBoxes) {
    box.new({ left: t.si, top: Math.max(t.fill, t.sl), right, bottom: Math.min(t.fill, t.sl),
      borderColor: color.new(color.red, 40), borderWidth: 1, bgColor: color.new(color.red, 85) });
    box.new({ left: t.si, top: Math.max(t.fill, t.tp), right, bottom: Math.min(t.fill, t.tp),
      borderColor: color.new(color.green, 40), borderWidth: 1, bgColor: color.new(color.green, 85) });
  }
  if (showLbls) {
    const a = atrE[t.si] || 0;
    label.new({ x: t.si, y: t.d === 1 ? low[t.si] - a * 0.6 : high[t.si] + a * 0.6, text: (t.d === 1 ? 'Compra' : 'Venta') + (t.why ? ' · ' + t.why : '') + '\nSL ' + f0(Math.abs(t.fill - t.sl) / pip) + ' · TP ' + f0(Math.abs(t.tp - t.fill) / pip) + ' pips',
      style: t.d === 1 ? 'up' : 'down', color: t.d === 1 ? '#1f9d63' : '#e5484d', textColor: color.white, size: 'small' });
    if (!open_) {
      const win = t.pips > 0;
      label.new({ x: t.xi, y: t.xp, text: t.why + ' ' + sgn(t.pips) + ' pips', style: t.d === 1 ? (win ? 'down' : 'up') : (win ? 'up' : 'down'),
        color: win ? '#1f9d63' : t.why === 'BE' ? color.gray : '#e5484d', textColor: color.white, size: 'small' });
    }
  }
};
for (const t of trades.slice(-150)) drawTrade(t, false);
if (cur) drawTrade(cur, true);

// Avisos (crea una alerta de indicador con «Cualquier llamada a alert()»)
if (cur && cur.si === last - (barstate.isconfirmed(last) ? 0 : 1))
  alert(NAME + ': ' + (cur.d === 1 ? 'COMPRA' : 'VENTA') + ' · SL ' + fmt(cur.sl, '#.00') + ' · TP ' + fmt(cur.tp, '#.00'), { index: cur.si, freq: 'bar' });

// ───────────────────────── Panel ─────────────────────────
if (showPanel && bar_count > 0) {
  const panel = table.new('top_right', { bgColor: color.new(color.black, 15), frameColor: color.gray });
  const cell = (c, r, t, col) => panel.cell(c, r, t, { color: col || color.white, size: 'small' });
  const tot = trades.reduce((a, t) => a + t.pips, 0);
  const wins = trades.filter((t) => t.pips > 0).length;
  const since = time[last] - 30 * 86400;
  const t30 = trades.filter((t) => time[t.xi] >= since);
  const p30 = t30.reduce((a, t) => a + t.pips, 0);
  cell(0, 0, NAME);
  cell(1, 0, cur ? (cur.d === 1 ? 'Compra activa' : 'Venta activa') : 'Sin operación', cur ? color.yellow : color.gray);
  cell(0, 1, 'Operaciones');
  cell(1, 1, trades.length + (trades.length ? ' · acierto ' + fmt(100 * wins / trades.length, '#') + ' %' : ''));
  cell(0, 2, 'Pips (todo lo cargado)');
  cell(1, 2, sgn(tot), tot >= 0 ? color.lime : color.red);
  cell(0, 3, 'Pips 30 días');
  cell(1, 3, sgn(p30) + ' (' + t30.length + ' ops)', p30 >= 0 ? color.lime : color.red);
  if (cur) {
    const live = (close[last] - cur.fill) * cur.d / pip;
    cell(0, 4, 'Resultado en curso');
    cell(1, 4, sgn(live) + ' pips', live >= 0 ? color.lime : color.red);
  }
}
`;

const SESSION_BREAKOUT = String.raw`// ============================================================================
//  XAUUSD Ruptura de Londres — rango de Asia (00:00-07:00 UTC) y ruptura en Londres
//  Idea: el oro suele moverse poco en Asia y elegir dirección en la apertura de Londres.
//  Entrada al cierre de la vela que rompe el rango; una operación al día como máximo.
//  Pensado para M5-M30. No es un consejo de inversión.
// ============================================================================
const NAME = 'Ruptura de Londres';
const DEF = { rr: 2, maxSl: 0, exitHour: 20, htf: 'Desactivado', sess: false };

const G_EST = 'Rango de Asia y ruptura';
const rangeEnd  = input('Fin del rango de Asia (hora UTC)', 7, { min: 1, max: 12, type: 'int', group: G_EST });
const lastEntry = input('Última hora para entrar (UTC)', 12, { min: 2, max: 22, type: 'int', group: G_EST });
const slMode    = input('SL en', 'Mitad del rango', { options: ['Mitad del rango', 'Lado contrario del rango'], group: G_EST });
const bufAtr    = input('Margen de la ruptura (×ATR)', 0.1, { min: 0, step: 0.05, group: G_EST });
const minRange  = input('Rango mínimo (pips)', 50, { min: 0, step: 10, group: G_EST });
const maxRange  = input('Rango máximo (pips)', 300, { min: 10, step: 10, group: G_EST });
const showRange = input('Dibujar el rango de Asia', true, { group: G_EST });

// rango de Asia de cada día (solo velas ya cerradas antes de la hora de fin)
const rHi = new Array(bar_count).fill(null), rLo = new Array(bar_count).fill(null);
const tradedDay = new Set();
{
  let day = -1, hi = -Infinity, lo = Infinity, done = false;
  for (let i = 0; i < bar_count; i++) {
    const d = Math.floor(time[i] / 86400);
    const h = new Date(time[i] * 1000).getUTCHours();
    if (d !== day) { day = d; hi = -Infinity; lo = Infinity; done = false; }
    if (h < rangeEnd) { hi = Math.max(hi, high[i]); lo = Math.min(lo, low[i]); }
    else done = true;
    if (done && hi > -Infinity) { rHi[i] = hi; rLo[i] = lo; }
  }
}
const pipSz = String(syminfo.ticker || '').toUpperCase().startsWith('XAU') ? 0.1 : syminfo.mintick * 10;
function signalAt(i) {
  if (rHi[i] === null || rHi[i - 1] === null) return null;
  const h = new Date(time[i] * 1000).getUTCHours();
  if (h >= lastEntry) return null;
  const day = Math.floor(time[i] / 86400);
  if (tradedDay.has(day)) return null;
  const width = (rHi[i] - rLo[i]) / pipSz;
  if (width < minRange || width > maxRange) return null;
  const buf = bufAtr * (ta_atr[i] || 0);
  const mid = (rHi[i] + rLo[i]) / 2;
  let s = null;
  if (close[i] > rHi[i] + buf && close[i - 1] <= rHi[i] + buf) s = { d: 1, sl: slMode === 'Mitad del rango' ? mid : rLo[i] };
  else if (close[i] < rLo[i] - buf && close[i - 1] >= rLo[i] - buf) s = { d: -1, sl: slMode === 'Mitad del rango' ? mid : rHi[i] };
  if (s) tradedDay.add(day);
  return s;
}
const ta_atr = ta.atr(14);
if (showRange) {
  plot(rHi, { title: 'Máximo de Asia', color: '#f59e0b', lineWidth: 1, style: 'dashed' });
  plot(rLo, { title: 'Mínimo de Asia', color: '#f59e0b', lineWidth: 1, style: 'dashed' });
}
` + ENGINE;

const TREND_PULLBACK = String.raw`// ============================================================================
//  XAUUSD Pullback de tendencia — EMA 50/200 a favor, retroceso a la EMA 21 y giro del RSI
//  Compra: EMA 50 > EMA 200 y cierre > EMA 200; el precio ha tocado la EMA 21 en las últimas
//  velas con el RSI enfriado (< nivel) y la vela de señal cierra por encima del máximo anterior
//  con el RSI de vuelta sobre 50. Venta al revés. SL bajo el mínimo reciente con margen ATR.
//  Pensado para M15-H4. No es un consejo de inversión.
// ============================================================================
const NAME = 'Pullback de tendencia';
const DEF = { rr: 2, maxSl: 3, exitHour: -1, htf: 'Desactivado', sess: false };

const G_EST = 'Tendencia y retroceso';
const fastLen  = input('EMA del retroceso', 21, { min: 2, type: 'int', group: G_EST });
const midLen   = input('EMA de tendencia', 50, { min: 2, type: 'int', group: G_EST });
const slowLen  = input('EMA lenta', 200, { min: 2, type: 'int', group: G_EST });
const lookback = input('Velas para buscar el retroceso', 5, { min: 1, max: 30, type: 'int', group: G_EST });
const rsiCool  = input('RSI enfriado (compra < nivel; venta > 100 - nivel)', 45, { min: 20, max: 50, group: G_EST });
const adxMin   = input('ADX mínimo (0 = sin filtro)', 18, { min: 0, step: 1, group: G_EST });
const swingLen = input('Velas para el mínimo/máximo del SL', 5, { min: 1, max: 30, type: 'int', group: G_EST });
const slBuf    = input('Margen del SL (×ATR)', 0.3, { min: 0, step: 0.05, group: G_EST });
const showEmas = input('Mostrar EMAs', true, { group: G_EST });

const eF = ta.ema(close, fastLen), eM = ta.ema(close, midLen), eS = ta.ema(close, slowLen);
const rsi = ta.rsi(close, 14);
const adx = ta.dmi(14, 14).adx;
const atr = ta.atr(14);
const ll = ta.lowest(low, swingLen), hh = ta.highest(high, swingLen);
function signalAt(i) {
  if (eS[i] === null || eM[i] === null || eF[i] === null || rsi[i] === null || rsi[i - 1] === null || i < lookback + 1) return null;
  if (adxMin > 0 && !(adx[i] >= adxMin)) return null;
  const up = eM[i] > eS[i] && close[i] > eS[i];
  const dn = eM[i] < eS[i] && close[i] < eS[i];
  let touchL = false, touchS = false, coolL = false, coolS = false;
  for (let k = i - lookback; k <= i; k++) {
    if (eF[k] === null || rsi[k] === null) continue;
    if (low[k] <= eF[k]) touchL = true;
    if (high[k] >= eF[k]) touchS = true;
    if (rsi[k] < rsiCool) coolL = true;
    if (rsi[k] > 100 - rsiCool) coolS = true;
  }
  if (up && touchL && coolL && close[i] > high[i - 1] && rsi[i] > 50 && close[i] > eF[i])
    return { d: 1, sl: ll[i] - slBuf * atr[i] };
  if (dn && touchS && coolS && close[i] < low[i - 1] && rsi[i] < 50 && close[i] < eF[i])
    return { d: -1, sl: hh[i] + slBuf * atr[i] };
  return null;
}
if (showEmas) {
  plot(eF, { title: 'EMA retroceso', color: '#f59e0b', lineWidth: 1 });
  plot(eM, { title: 'EMA tendencia', color: '#3d5ce0', lineWidth: 1 });
  plot(eS, { title: 'EMA lenta', color: '#9c27b0', lineWidth: 2 });
}
` + ENGINE;

const MEAN_REVERSION = String.raw`// ============================================================================
//  XAUUSD Reversión a la media — vuelta dentro de las Bandas de Bollinger en mercado lateral
//  Compra: la vela anterior cerró fuera de la banda inferior con RSI sobrevendido y la vela
//  de señal vuelve a cerrar dentro, con ADX bajo (sin tendencia fuerte). Venta al revés.
//  Objetivo: la banda media (o un múltiplo del riesgo). Pensado para M5-H1.
//  No es un consejo de inversión.
// ============================================================================
const NAME = 'Reversión a la media';
const DEF = { rr: 1.5, maxSl: 2.5, exitHour: -1, htf: 'Desactivado', sess: false };

const G_EST = 'Bandas y filtro de rango';
const bbLen    = input('Bollinger: longitud', 20, { min: 5, type: 'int', group: G_EST });
const bbMult   = input('Bollinger: desviaciones', 2.0, { min: 1, step: 0.1, group: G_EST });
const rsiLow   = input('RSI sobrevendido (venta: 100 - nivel)', 30, { min: 5, max: 45, group: G_EST });
const adxMax   = input('ADX máximo (mercado lateral)', 25, { min: 5, step: 1, group: G_EST });
const target   = input('Objetivo', 'Banda media', { options: ['Banda media', 'Múltiplo del riesgo'], group: G_EST });
const swingLen = input('Velas para el extremo del SL', 3, { min: 1, max: 20, type: 'int', group: G_EST });
const slBuf    = input('Margen del SL (×ATR)', 0.3, { min: 0, step: 0.05, group: G_EST });
const minRr    = input('Beneficio mínimo hasta la banda media (R)', 0.8, { min: 0, step: 0.1, group: G_EST });
const showBb   = input('Mostrar bandas', true, { group: G_EST });

const bb = ta.bb(close, bbLen, bbMult);
const rsi = ta.rsi(close, 14);
const adx = ta.dmi(14, 14).adx;
const atr = ta.atr(14);
const ll = ta.lowest(low, swingLen), hh = ta.highest(high, swingLen);
function signalAt(i) {
  const lo = bb.lower, up = bb.upper, mid = bb.middle;
  if (lo[i] === null || lo[i - 1] === null || rsi[i - 1] === null || !(adx[i] !== null && adx[i] <= adxMax)) return null;
  let s = null;
  if (close[i - 1] < lo[i - 1] && rsi[i - 1] < rsiLow && close[i] > lo[i] && close[i] > open[i])
    s = { d: 1, sl: ll[i] - slBuf * atr[i] };
  else if (close[i - 1] > up[i - 1] && rsi[i - 1] > 100 - rsiLow && close[i] < up[i] && close[i] < open[i])
    s = { d: -1, sl: hh[i] + slBuf * atr[i] };
  if (!s) return null;
  if (target === 'Banda media') {
    const risk = Math.abs(close[i] - s.sl);
    const rew = (mid[i] - close[i]) * s.d;
    if (!(rew > 0) || rew < minRr * risk) return null;
    s.tp = mid[i];
  }
  return s;
}
if (showBb) {
  plot(bb.upper, { title: 'Banda superior', color: '#787b86', lineWidth: 1 });
  plot(bb.middle, { title: 'Banda media', color: '#f59e0b', lineWidth: 1, style: 'dotted' });
  plot(bb.lower, { title: 'Banda inferior', color: '#787b86', lineWidth: 1 });
}
` + ENGINE;

export const XAU_SESSION_BREAKOUT = SESSION_BREAKOUT;
export const XAU_TREND_PULLBACK = TREND_PULLBACK;
export const XAU_MEAN_REVERSION = MEAN_REVERSION;
