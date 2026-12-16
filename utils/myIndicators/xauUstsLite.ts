/**
 * «XAUUSD ULTIMATE SMART TRADING SYSTEM PRO LITE» de Rubén, portado de Pine Script v6
 * a la API de scripts de Atalaya: confluencias SMC/ICT/Price Action, 8 estrategias con
 * operaciones virtuales y ponderación adaptativa, multitemporalidad sin repintado,
 * zonas institucionales, SL/TP automáticos, dashboard, panel estadístico y avisos.
 */
export const XAU_USTS_LITE = String.raw`// ═══════════════════════════════════════════════════════════════════════════
//  XAUUSD ULTIMATE SMART TRADING SYSTEM PRO · LITE (portado de Pine Script v6)
//  Sistema de análisis por confluencias para XAUUSD (oro).
//  Notas de honestidad:
//   · El «aprendizaje» es estadístico: pondera las 8 estrategias según sus
//     resultados en operaciones virtuales cerradas. No es inteligencia artificial.
//   · Las puntuaciones son reglas de confluencia, no probabilidades de acierto.
//   · Los resultados históricos no garantizan resultados futuros.
//  Avisos: crea una alerta de indicador con «Cualquier llamada a alert()».
// ═══════════════════════════════════════════════════════════════════════════

// ───────────────────────── ENTRADAS ─────────────────────────
const TF_OPTS = ['5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1D', '1W'];
const G_GEN = '① General';
const modeIn        = input('Modo de trading', 'AGRESIVO', { options: ['CONSERVADOR', 'EQUILIBRADO', 'AGRESIVO'], group: G_GEN });
const useCustomMin  = input('Puntuación mínima personalizada', false, { inline: 'min', group: G_GEN });
const customMin     = input('Mínimo', 85, { min: 0, max: 100, type: 'int', inline: 'min', group: G_GEN });
const confirmCandle = input('Confirmación de vela', true, { group: G_GEN });
const antiRepaint   = input('Anti-repainting (señal solo al cierre de vela)', true, { group: G_GEN });
const useHtfFilter  = input('Filtro de tendencia superior', true, { group: G_GEN });
const useVolFilter  = input('Filtro de volatilidad', true, { group: G_GEN });
const useSessFilter = input('Filtro de sesiones', true, { group: G_GEN });
const qualIn        = input('Filtro de calidad (modo AGRESIVO)', 'Alto', { options: ['Desactivado', 'Medio', 'Alto'], tooltip: 'Medio: ni H1 ni H4 pueden ir en contra y al menos uno debe ir a favor. Alto: H1 y H4 a favor. Solo afecta al modo AGRESIVO.', group: G_GEN });

const G_TF = '② Temporalidades';
const tfConfIn = input('Confirmación (M15)', '15m', { options: TF_OPTS, type: 'timeframe', group: G_TF });
const tfMidIn  = input('Tendencia intermedia (H1)', '1h', { options: TF_OPTS, type: 'timeframe', group: G_TF });
const tfMainIn = input('Tendencia principal (H4)', '4h', { options: TF_OPTS, type: 'timeframe', group: G_TF });
const tfCtxIn  = input('Contexto (D1)', '1D', { options: TF_OPTS, type: 'timeframe', group: G_TF });

const G_ST = '③ Estructura y liquidez';
const swInt    = input('Swing interno (velas)', 3, { min: 2, max: 10, type: 'int', group: G_ST });
const swExt    = input('Swing externo (velas)', 10, { min: 5, max: 30, type: 'int', group: G_ST });
const eqTol    = input('Tolerancia EQH / EQL (×ATR)', 0.10, { min: 0.01, step: 0.01, group: G_ST });
const recentN  = input('Ventana de eventos recientes (velas)', 10, { min: 3, max: 50, type: 'int', group: G_ST });
const dispMult = input('Desplazamiento mínimo (×ATR)', 1.2, { min: 0.5, step: 0.1, group: G_ST });

const G_ZN = '④ Zonas';
const obLook    = input('Búsqueda de Order Block (velas)', 30, { min: 5, max: 100, type: 'int', group: G_ZN });
const fvgMin    = input('Tamaño mínimo FVG (×ATR)', 0.15, { min: 0, step: 0.05, group: G_ZN });
const zoneAge   = input('Antigüedad máxima de zona (velas)', 400, { min: 50, max: 2000, type: 'int', group: G_ZN });
const zoneTouch = input('Validez del toque de zona (velas)', 3, { min: 1, max: 10, type: 'int', group: G_ZN });
const zoneExt   = input('Extensión a la derecha (velas)', 15, { min: 0, max: 100, type: 'int', group: G_ZN });

const G_SS = '⑤ Sesiones (hora de Nueva York por defecto)';
const tz        = input('Zona horaria', 'America/New_York', { group: G_SS });
const sAsia     = input('Asia', '1900-0300', { type: 'session', group: G_SS });
const sLon      = input('Londres', '0300-1130', { type: 'session', group: G_SS });
const sNy       = input('Nueva York', '0800-1700', { type: 'session', group: G_SS });
const sLkz      = input('London Kill Zone', '0200-0500', { type: 'session', group: G_SS });
const sNkz      = input('New York Kill Zone', '0700-1000', { type: 'session', group: G_SS });
const sSb       = input('Silver Bullet', '1000-1100', { type: 'session', group: G_SS });
const allowAsia = input('Permitir señales en Asia', false, { group: G_SS });
const allowLon  = input('Permitir señales en Londres', true, { group: G_SS });
const allowNy   = input('Permitir señales en Nueva York', true, { group: G_SS });

const G_NW = '⑥ Noticias de alto impacto (exclusión manual)';
const T0 = 1767225600; // 01/01/2026 00:00 UTC
const useNews   = input('Activar exclusión por noticias', false, { group: G_NW });
const useMacro  = input('Evitar horas de datos macro de EE. UU. (todos los días)', false, { tooltip: 'Bloquea señales nuevas de 08:25 a 08:45 y de 09:55 a 10:15 (hora de Nueva York), que es cuando salen la mayoría de datos importantes (NFP, IPC, ISM...). No lee un calendario económico: es un bloqueo por horario.', group: G_NW });
const macro1    = input('Bloqueo macro 1', '0825-0845', { type: 'session', group: G_NW });
const macro2    = input('Bloqueo macro 2', '0955-1015', { type: 'session', group: G_NW });
const useDaily  = input('Ventana diaria fija', false, { inline: 'nd', group: G_NW });
const newsDaily = input('Franja diaria', '0825-0845', { type: 'session', inline: 'nd', group: G_NW });
const n1s = input('Ventana 1 · inicio', T0, { type: 'time', group: G_NW });
const n1e = input('Ventana 1 · fin', T0, { type: 'time', group: G_NW });
const n2s = input('Ventana 2 · inicio', T0, { type: 'time', group: G_NW });
const n2e = input('Ventana 2 · fin', T0, { type: 'time', group: G_NW });
const n3s = input('Ventana 3 · inicio', T0, { type: 'time', group: G_NW });
const n3e = input('Ventana 3 · fin', T0, { type: 'time', group: G_NW });

const G_RK = '⑦ Stop Loss y Take Profit';
const atrLen   = input('Periodo ATR', 14, { min: 5, max: 50, type: 'int', group: G_RK });
const slBuf    = input('Margen de seguridad del SL (×ATR)', 0.25, { min: 0, step: 0.05, group: G_RK });
const minSlAtr = input('SL mínimo (×ATR)', 0.5, { min: 0.1, step: 0.1, group: G_RK });
const maxSlAtr = input('SL máximo (×ATR)', 3.0, { min: 0.5, step: 0.1, group: G_RK });
const tp1R     = input('TP1 (R)', 1.0, { min: 0.25, step: 0.25, group: G_RK });
const tp2R     = input('TP2 (R)', 2.0, { min: 0.5, step: 0.25, group: G_RK });
const tp3R     = input('TP3 (R)', 3.0, { min: 0.75, step: 0.25, group: G_RK });
const mainTp   = input('TP principal dibujado', 'TP2', { options: ['TP1', 'TP2', 'TP3'], group: G_RK });
const moveBE   = input('Mover el SL a breakeven tras TP1 (si no, el SL queda fijo)', false, { group: G_RK, tooltip: 'Desactivado: el SL de cada operación queda fijo donde se dio la señal hasta el final.' });
const nextOpen = input('Simular entrada en la apertura de la vela siguiente (más realista)', true, { group: G_RK });

const G_LR = '⑧ Aprendizaje estadístico adaptativo';
const useAdaptive = input('Ponderación adaptativa de estrategias', true, { group: G_LR });
const lrWin       = input('Ventana (operaciones por estrategia)', 100, { min: 20, max: 500, type: 'int', group: G_LR });
const lrMin       = input('Muestra mínima (operaciones cerradas)', 30, { min: 5, max: 200, type: 'int', group: G_LR });

const POS_OPTS = ['Arriba derecha', 'Arriba izquierda', 'Abajo derecha', 'Abajo izquierda'];
const G_VS = '⑨ Diseño';
const showDash  = input('Dashboard', true, { group: G_VS });
const dashPosIn = input('Posición del dashboard', 'Arriba derecha', { options: POS_OPTS, group: G_VS });
const txtSizeIn = input('Tamaño de texto', 'Pequeño', { options: ['Diminuto', 'Pequeño', 'Normal'], group: G_VS });
const showBreak = input('Desglose de confirmaciones', false, { group: G_VS });
const showStats = input('Panel estadístico avanzado', false, { group: G_VS });
const statPosIn = input('Posición del panel estadístico', 'Abajo derecha', { options: POS_OPTS, group: G_VS });
const showZones = input('Zonas institucionales (3 BUY + 3 SELL)', true, { group: G_VS });
const showTrade = input('Operación: entrada, SL, TP y rectángulos', true, { group: G_VS });
const histN     = input('Historial de operaciones visibles', 5, { min: 0, max: 12, type: 'int', group: G_VS });
const statN     = input('Operaciones en la estadística (pips)', 5000, { min: 10, max: 5000, type: 'int', group: G_VS });
const spreadPip = input('Coste de spread por operación (pips; 1 pip = 0.10)', 3.0, { min: 0, step: 0.5, group: G_VS });
const cBuy      = input('Color de compra', '#26a69a', { type: 'color', group: G_VS });
const cSell     = input('Color de venta', '#ef5350', { type: 'color', group: G_VS });

const G_AL = '⑪ Alertas';
const alSignal  = input('BUY / SELL', true, { group: G_AL });
const alPremium = input('Señal premium (≥ 90)', true, { group: G_AL });
const alZone    = input('Entrada en zona de compra / venta', true, { group: G_AL });
const alStruct  = input('BOS / CHoCH', true, { group: G_AL });
const alSweep   = input('Liquidity Sweep', true, { group: G_AL });
const alTrade   = input('SL / TP1 / TP2 / TP3 alcanzados', true, { group: G_AL });
const alTrend   = input('Cambio de tendencia', true, { group: G_AL });

// Filtros extra (apartado Resultados → Mejorar). Desactivados por defecto: el indicador funciona igual que el original.
const G_XF = 'Filtros extra (apartado Resultados)';
const xfDir   = input('Dirección de las operaciones', 'Ambas', { options: ['Ambas', 'Solo compras', 'Solo ventas'], group: G_XF });
const xfHours = input('Horas sin operar (UTC, p. ej. 13,14,20)', '', { group: G_XF, tooltip: 'Hora de apertura de la vela de la señal, en UTC (Madrid = UTC+1 en invierno, UTC+2 en verano).' });
const xfDays  = input('Días sin operar (lu,ma,mi,ju,vi)', '', { group: G_XF });
const xfH = new Set(String(xfHours).split(/[\s,;]+/).filter((x) => x !== '').map(Number).filter((h) => Number.isInteger(h) && h >= 0 && h < 24));
const xfD = new Set(String(xfDays).toLowerCase().split(/[\s,;]+/).map((d) => ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sa'].indexOf(d.slice(0, 2))).filter((d) => d >= 0));
const xfOk = (k, d) => {
  if ((xfDir === 'Solo compras' && d === -1) || (xfDir === 'Solo ventas' && d === 1)) return false;
  if (xfH.size === 0 && xfD.size === 0) return true;
  const dt = new Date(time[k] * 1000);
  return !xfH.has(dt.getUTCHours()) && !xfD.has(dt.getUTCDay());
};

// ───────────────────────── MOTOR GENERAL ─────────────────────────
const n = bar_count;
const NONE = 9999;
const modeId   = modeIn === 'CONSERVADOR' ? 0 : modeIn === 'EQUILIBRADO' ? 1 : 2;
const qualId   = qualIn === 'Alto' ? 2 : qualIn === 'Medio' ? 1 : 0;
const minScore = useCustomMin ? customMin : modeId === 0 ? 85 : modeId === 1 ? 75 : 60;
const minRR    = modeId === 0 ? 2.0 : modeId === 1 ? 1.5 : 1.0;
const volLo    = modeId === 0 ? 0.7 : modeId === 1 ? 0.5 : 0.4;
const volHi    = modeId === 0 ? 1.8 : modeId === 1 ? 2.2 : 2.6;
const momMin   = modeId === 0 ? 6.0 : modeId === 1 ? 4.0 : 2.0;
const ADX_LAT  = 18.0;
const isGold   = /XAU|GOLD/i.test(syminfo.ticker);
const ENG  = ['SMC', 'ICT', 'Tendencia', 'EMA+RSI+MACD', 'Ruptura', 'Barrido+Reversión', 'Price Action', 'Reversión media'];
const SESS = ['Asia', 'Londres', 'Nueva York', 'Solape L-NY', 'Fuera de sesión'];
// pips netos de una operación (1 pip = 0.10 en el oro) y texto con signo
const pipsOf = (t, r) => r * t.risk / 0.10 - spreadPip;
const fPips = (p) => (p >= 0 ? '+' : '') + fmt(p, '#.#') + ' pips';
const mt = (x) => (x === null || x === undefined || !isFinite(x) ? '—' : x.toFixed(syminfo.precision));
const nn = (v) => v !== null && v !== undefined && !Number.isNaN(v);
const gt = (a, b) => nn(a) && nn(b) && a > b;
const lt = (a, b) => nn(a) && nn(b) && a < b;
const S = (arr, k) => arr.map((_, i) => (i - k >= 0 ? arr[i - k] : null));

// Temporalidad pedida o la del gráfico si esta es mayor (evita datos intrabarra)
const tfName = (sec) => (sec < 3600 ? 'M' + Math.round(sec / 60) : sec < 86400 ? 'H' + Math.round(sec / 3600) : sec < 604800 ? 'D1' : sec < 2419200 ? 'W1' : 'MN');
const effTf = (tf) => Math.max(timeframe.in_seconds(tf), timeframe.seconds);
const fDir = (s) => (s >= 3 ? 1 : s <= -3 ? -1 : 0);
const fPos = (p) => (p === 'Arriba derecha' ? 'top_right' : p === 'Arriba izquierda' ? 'top_left' : p === 'Abajo izquierda' ? 'bottom_left' : 'bottom_right');
const fNum = (x, f) => (nn(x) ? fmt(x, f) : '—');
const fClass = (s) => (s >= 90 ? 'Premium' : s >= 85 ? 'Fuerte' : s >= 80 ? 'Buena' : s >= 70 ? 'Moderada' : s >= 60 ? 'Débil' : 'No operar');

// Estructura de mercado por pivotes confirmados (sin repaint: el pivote se confirma len velas después)
function structure(d, len) {
  const N = d.close.length;
  const ph = d.ta.pivothigh(d.high, len, len), pl = d.ta.pivotlow(d.low, len, len);
  const o = { trend: [], bosUp: [], chUp: [], bosDn: [], chDn: [], sh: [], sl: [], newH: [], newL: [] };
  let sh = null, sl = null, trend = 0, shDone = true, slDone = true;
  for (let i = 0; i < N; i++) {
    const newH = ph[i] !== null, newL = pl[i] !== null;
    if (newH) { sh = ph[i]; shDone = false; }
    if (newL) { sl = pl[i]; slDone = false; }
    const brkUp = !shDone && d.close[i] > sh;
    const brkDn = !slDone && d.close[i] < sl && !brkUp;
    o.bosUp.push(brkUp && trend >= 0); o.chUp.push(brkUp && trend < 0);
    o.bosDn.push(brkDn && trend <= 0); o.chDn.push(brkDn && trend > 0);
    if (brkUp) { shDone = true; trend = 1; }
    if (brkDn) { slDone = true; trend = -1; }
    o.trend.push(trend); o.sh.push(sh); o.sl.push(sl); o.newH.push(newH); o.newL.push(newL);
  }
  return o;
}

// Sesgo de una temporalidad: 5 votos (EMA50, EMA50/200, Supertrend, DMI, estructura).
// request.security devuelve los valores de la vela ANTERIOR (ya cerrada) → sin repainting.
function bias(h) {
  const e50 = h.ta.ema(h.close, 50), e200 = h.ta.ema(h.close, 200);
  const st = h.ta.supertrend(3.0, 10), dm = h.ta.dmi(14, 14), stc = structure(h, 5);
  const s = h.close.map((c, i) => (gt(c, e50[i]) ? 1 : -1) + (gt(e50[i], e200[i]) ? 1 : -1) + (lt(st.direction[i], 0) ? 1 : -1) + (gt(dm.plus[i], dm.minus[i]) ? 1 : -1) + stc.trend[i]);
  return [s, h.high, h.low];
}

// ───────────────────────── INDICADORES TÉCNICOS ─────────────────────────
const atrA   = ta.atr(atrLen);
const ema9   = ta.ema(close, 9), ema20 = ta.ema(close, 20), ema50 = ta.ema(close, 50), ema200 = ta.ema(close, 200);
const sma200 = ta.sma(close, 200);
const vwapV  = ta.vwap();
const rsiA   = ta.rsi(close, 14);
const macd   = ta.macd(close, 12, 26, 9);
const macdL = macd.macd, macdS = macd.signal, macdH = macd.hist;
const bb     = ta.bb(close, 20, 2.0);
const bbw    = bb.middle.map((m, i) => (nn(m) && m !== 0 && nn(bb.upper[i]) ? (bb.upper[i] - bb.lower[i]) / m : null));
const rsiK   = ta.sma(ta.stoch(rsiA, rsiA, rsiA, 14), 3);
const rsiD   = ta.sma(rsiK, 3);
const dmiA   = ta.dmi(14, 14);
const diP = dmiA.plus, diM = dmiA.minus, adx = dmiA.adx;
const stA    = ta.supertrend(3.0, 10);
const stDir  = stA.direction;
const donch  = (len) => { const lo = ta.lowest(low, len), hi = ta.highest(high, len); return lo.map((v, i) => (nn(v) && nn(hi[i]) ? (v + hi[i]) / 2 : null)); };
const tenkan = donch(9), kijun = donch(26), spanB = donch(52);
const spanA  = tenkan.map((v, i) => (nn(v) && nn(kijun[i]) ? (v + kijun[i]) / 2 : null));
const sA25 = S(spanA, 25), sB25 = S(spanB, 25);
const cloudTop = sA25.map((v, i) => (nn(v) && nn(sB25[i]) ? Math.max(v, sB25[i]) : null));
const cloudBot = sA25.map((v, i) => (nn(v) && nn(sB25[i]) ? Math.min(v, sB25[i]) : null));
const trA    = ta.tr();
const atrSma = ta.sma(atrA, 100);
const bbwPct = ta.percentile_linear_interpolation(bbw, 100, 20);
const rsiMin3 = ta.lowest(rsiA, 3), rsiMax3 = ta.highest(rsiA, 3);
const xEmaU = ta.crossover(ema9, ema20), xEmaD = ta.crossunder(ema9, ema20);
const xMacdU = ta.crossover(macdL, macdS), xMacdD = ta.crossunder(macdL, macdS);
const low3 = ta.lowest(low, 3), high3 = ta.highest(high, 3);
const dHighA = S(ta.highest(high, 20), 1), dLowA = S(ta.lowest(low, 20), 1);

// ───────────────────────── ANÁLISIS MULTITEMPORAL (sin repaint) ─────────────────────────
const [s15, , ] = request.security(tfConfIn, bias);
const [s60, , ] = request.security(tfMidIn, bias);
const [s240, , ] = request.security(tfMainIn, bias);
const [sD, pdhA, pdlA] = request.security(tfCtxIn, bias);
const [pwhA, pwlA] = request.security('1W', (h) => [h.high, h.low]);

// ───────────────────────── SESIONES, KILL ZONES Y NOTICIAS ─────────────────────────
const intraday = timeframe.isintraday;
const inS = (spec) => time.map((t) => intraday && inSession(t, spec, tz));
const inAsiaA = inS(sAsia), inLonA = inS(sLon), inNyA = inS(sNy), inLkzA = inS(sLkz), inNkzA = inS(sNkz), inSbA = inS(sSb);
const inDailyNewsA = inS(newsDaily), inMacroA = useMacro ? time.map((t) => intraday && (inSession(t, macro1, tz) || inSession(t, macro2, tz))) : null;
const sessApplies = useSessFilter && intraday && timeframe.seconds < 14400;
// Rango (máximo/mínimo) de la última sesión completada
function sessRange(inA) {
  let cH = null, cL = null, pH = null, pL = null; const H = [], L = [];
  for (let i = 0; i < n; i++) {
    const on = inA[i], prev = i > 0 ? inA[i - 1] : false;
    if (!on && prev) { pH = cH; pL = cL; }
    if (on && !prev) { cH = high[i]; cL = low[i]; }
    else if (on) { cH = Math.max(cH, high[i]); cL = Math.min(cL, low[i]); }
    H.push(pH); L.push(pL);
  }
  return [H, L];
}
const [asHA, asLA] = sessRange(inAsiaA), [lnHA, lnLA] = sessRange(inLonA), [nyHA, nyLA] = sessRange(inNyA);

// ───────────────────────── SMART MONEY CONCEPTS ─────────────────────────
const iSt = structure({ close, high, low, ta }, swInt);
const eSt = structure({ close, high, low, ta }, swExt);

// ───────────────────────── ESTADÍSTICA ADAPTATIVA ─────────────────────────
const mkStats = () => ({ r: [], nAll: 0, sumAll: 0, w: 1.0 });
const addR = (s, r) => { s.r.push(r); if (s.r.length > lrWin) s.r.shift(); s.nAll++; s.sumAll += r; };
function metrics(s) {
  const N = s.r.length; let gw = 0, gl = 0, wins = 0, losses = 0, eq = 0, pk = 0, dd = 0;
  for (const x of s.r) {
    if (x > 0) { gw += x; wins++; } else if (x < 0) { gl -= x; losses++; }
    eq += x; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq);
  }
  return {
    n: N, wr: N > 0 ? 100 * wins / N : null, pf: gl > 0 ? gw / gl : gw > 0 ? 99 : null, ex: N > 0 ? (gw - gl) / N : null,
    aw: wins > 0 ? gw / wins : null, al: losses > 0 ? gl / losses : null, dd,
  };
}
const stdevOf = (a) => { if (a.length === 0) return 0; const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length); };
// Peso de una estrategia (0.25-1.75): expectativa reciente (60 %) y general (40 %), penaliza PF < 1,
// drawdown alto e irregularidad, y encoge el ajuste hacia 1.0 con muestras pequeñas (anti-sobreajuste).
function reweight(s) {
  const m = metrics(s); let w = 1.0;
  if (m.n >= lrMin) {
    const expAll = s.nAll > 0 ? s.sumAll / s.nAll : 0;
    const e = 0.6 * (m.ex ?? 0) + 0.4 * expAll;
    let raw = 1.0 + Math.max(-0.6, Math.min(0.6, e));
    raw -= (m.pf ?? 1) < 1 ? 0.2 : 0;
    raw -= m.dd > 10 ? 0.2 : m.dd > 6 ? 0.1 : 0;
    raw -= stdevOf(s.r) > 1.5 ? 0.1 : 0;
    const k = Math.min(1, m.n / 100);
    w = 1 + k * (raw - 1);
  }
  s.w = Math.max(0.25, Math.min(1.75, w));
}

// ───────────────────────── ESTADO PERSISTENTE (var) ─────────────────────────
const MAXZ = 25;
const buyZ = [], sellZ = [];
let zSeq = 0, lastBullOb = -1, lastBearOb = -1;
let tBuyBar = -100000, tBuyId = 0, tBuySc = 0, tBuyBot = null, tSellBar = -100000, tSellId = 0, tSellSc = 0, tSellTop = null;
let lastBrkUBar = -100000, lastBrkDBar = -100000;
let eqhLvl = null, eqlLvl = null, lastIH = null, lastIL = null;
let brokenRes = null, brokenResBar = -100000, brokenSup = null, brokenSupBar = -100000;
const last = {}; // última vela en que se cumplió cada condición (para barssince)
const mark = (k, c, i) => { if (c) last[k] = i; };
const bs = (k, i) => (last[k] === undefined ? NONE : i - last[k]);
const engSt = [0, 1, 2, 3, 4, 5, 6, 7].map(mkStats);
const engTr = new Array(8).fill(null);
const sessSt = [0, 1, 2, 3, 4].map(mkStats);
const sysSt = mkStats();
let act = null;
const hist = [];
const pipsHist = [], pipsTime = [];
const pipSzD = 0.10;
let lastSigDir = 0, lastSigZone = 0, lastSigBar = -100000, lastSigTime = null, nSignals = 0;
let prevTrendState = null;
const C_SL = '#f23645', C_TP = '#089981';
const plEntry = new Array(n).fill(null), plSl = new Array(n).fill(null), plTp = new Array(n).fill(null), plScore = new Array(n).fill(null);
const condL = new Array(n).fill(false), condS = new Array(n).fill(false), condP = new Array(n).fill(false);
let L = null; // valores de la última vela para el dashboard

// ── Señales congeladas ──
// Cada vela cerrada con señal se guarda (persist) con su entrada, SL y TP. En las siguientes
// ejecuciones esas velas no se recalculan: se reutilizan las señales guardadas tal cual, así
// los niveles no cambian aunque lleguen velas nuevas, se recargue la página o se refresquen
// los datos de otras temporalidades. persist es null en el replay y en el probador.
const MEM_V = 2; // v2: tramos de velas calculadas sin huecos (v1 congelaba también los huecos)
const mem = persist;
if (mem && mem.v !== MEM_V) { for (const k of Object.keys(mem)) delete mem[k]; mem.v = MEM_V; mem.sig = []; mem.cov = []; }
const idxOfTime = new Map();
for (let i = 0; i < n; i++) idxOfTime.set(time[i], i);
if (mem && mem.sig.length > 0) {
  // si las velas ya no son las mismas (otra fuente de datos, datos de ejemplo…) se empieza de cero
  let chk = 0, bad = 0;
  for (const g of mem.sig) { const k = idxOfTime.get(g.t); if (k === undefined) continue; chk++; if (Math.abs(close[k] - g.c) > Math.abs(g.c) * 0.01) bad++; }
  if (chk > 0 && bad * 2 > chk) { mem.sig = []; mem.cov = []; }
}
const frozenSig = new Map(mem ? mem.sig.map((g) => [g.t, g]) : []);
// Solo se congelan las velas que ya se calcularon de verdad (tramos sin huecos): si faltaban
// velas (app en segundo plano, sin conexión…), al recargarlas se calculan con normalidad.
const covList = mem ? mem.cov : [];
const isFrozen = (t) => {
  let lo = 0, hi = covList.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (t < covList[m][0]) hi = m - 1; else if (t > covList[m][1]) lo = m + 1; else return true; }
  return false;
};

const pushZ = (arr, z) => { if (arr.length >= MAXZ) arr.splice(0, 1); arr.push(z); };
const tpMain = (t) => (mainTp === 'TP1' ? t.tp1 : mainTp === 'TP2' ? t.tp2 : t.tp3);

for (let i = 0; i < n; i++) {
  const c = close[i], o = open[i], hi = high[i], lo = low[i];
  const atr = atrA[i];
  const hl2i = (hi + lo) / 2;
  const confirmed = barstate.isconfirmed(i);

  // ── Multitemporal ──
  const b15 = fDir(s15[i] ?? 0), b60 = fDir(s60[i] ?? 0), b240 = fDir(s240[i] ?? 0);
  const pdh = pdhA[i], pdl = pdlA[i], pwh = pwhA[i], pwl = pwlA[i];
  const htfContra = (b240 === 1 && b60 === -1) || (b240 === -1 && b60 === 1);
  const htfDir = b240 !== 0 ? b240 : b60;
  const trendState = htfContra ? 0 : b240 !== 0 ? b240 : b60;

  // ── Sesiones ──
  const inAsia = inAsiaA[i], inLon = inLonA[i], inNy = inNyA[i], inLkz = inLkzA[i], inNkz = inNkzA[i], inSb = inSbA[i];
  const sessId = inLon && inNy ? 3 : inLon ? 1 : inNy ? 2 : inAsia ? 0 : 4;
  const sessOk = !sessApplies || (allowAsia && inAsia) || (allowLon && inLon) || (allowNy && inNy);
  const t = time[i];
  const inNewsWin = (t >= n1s && t < n1e) || (t >= n2s && t < n2e) || (t >= n3s && t < n3e) || (useDaily && inDailyNewsA[i]);
  const inMacro = useMacro && inMacroA[i];
  const newsOk = (!useNews || !inNewsWin) && !inMacro;

  // ── Volatilidad y momentum ──
  const atrRatio = nn(atr) && nn(atrSma[i]) && atrSma[i] > 0 ? atr / atrSma[i] : null;
  mark('shock', i > 0 && nn(atrA[i - 1]) && trA[i] > 3 * atrA[i - 1], i);
  const shockRec = bs('shock', i) < 3;
  mark('sqz', nn(bbw[i]) && nn(bbwPct[i]) && bbw[i] <= bbwPct[i], i);
  const sqzRec = bs('sqz', i) <= 10;
  const lateral = lt(adx[i], ADX_LAT);
  const macdUp = i > 0 && gt(macdH[i], macdH[i - 1]);
  const macdDn = i > 0 && lt(macdH[i], macdH[i - 1]);
  const stochUp = gt(rsiK[i], rsiD[i]) && lt(rsiK[i], 80);
  const stochDn = lt(rsiK[i], rsiD[i]) && gt(rsiK[i], 20);
  mark('stOS', lt(rsiK[i], 20), i); mark('stOB', gt(rsiK[i], 80), i);
  const bsStochOS = bs('stOS', i), bsStochOB = bs('stOB', i);
  const rsi = rsiA[i];

  // ── Estructura ──
  const iTrend = iSt.trend[i], eTrend = eSt.trend[i];
  const iSH = iSt.sh[i], iSL = iSt.sl[i], eSH = eSt.sh[i], eSL = eSt.sl[i];
  const eBosU = eSt.bosUp[i], eChU = eSt.chUp[i], eBosD = eSt.bosDn[i], eChD = eSt.chDn[i];
  const brkU = iSt.bosUp[i] || iSt.chUp[i] || eBosU || eChU;
  const brkD = iSt.bosDn[i] || iSt.chDn[i] || eBosD || eChD;
  mark('brkU', brkU, i); mark('brkD', brkD, i);
  mark('chU', iSt.chUp[i] || eChU, i); mark('chD', iSt.chDn[i] || eChD, i);
  const bsBrkU = bs('brkU', i), bsBrkD = bs('brkD', i), bsChU = bs('chU', i), bsChD = bs('chD', i);
  if (brkU) lastBrkUBar = i;
  if (brkD) lastBrkDBar = i;

  // Equal Highs / Equal Lows (liquidez interna)
  if (iSt.newH[i]) { if (nn(lastIH) && nn(atr) && Math.abs(iSH - lastIH) <= eqTol * atr) eqhLvl = Math.max(iSH, lastIH); lastIH = iSH; }
  if (iSt.newL[i]) { if (nn(lastIL) && nn(atr) && Math.abs(iSL - lastIL) <= eqTol * atr) eqlLvl = Math.min(iSL, lastIL); lastIL = iSL; }

  // Barrido de liquidez: mecha más allá del nivel y cierre de vuelta
  const pLow = i > 0 ? low[i - 1] : null, pHigh = i > 0 ? high[i - 1] : null;
  const swL = (lvl) => nn(lvl) && lo < lvl && c > lvl && nn(pLow) && pLow >= lvl;
  const swH = (lvl) => nn(lvl) && hi > lvl && c < lvl && nn(pHigh) && pHigh <= lvl;
  const sw4 = swL(asLA[i]), sh4 = swH(asHA[i]), sw8 = swL(eqlLvl), sh8 = swH(eqhLvl);
  const swExtL = swL(eSL) || swL(pdl) || swL(pwl) || sw4 || swL(lnLA[i]) || swL(nyLA[i]);
  const swIntL = swL(iSL) || sw8;
  const swExtH = swH(eSH) || swH(pdh) || swH(pwh) || sh4 || swH(lnHA[i]) || swH(nyHA[i]);
  const swIntH = swH(iSH) || sh8;
  mark('swExtL', swExtL, i); mark('swIntL', swIntL, i); mark('swExtH', swExtH, i); mark('swIntH', swIntH, i);
  const bsSwExtL = bs('swExtL', i), bsSwIntL = bs('swIntL', i), bsSwExtH = bs('swExtH', i), bsSwIntH = bs('swIntH', i);
  const bsSwL = Math.min(bsSwExtL, bsSwIntL), bsSwH = Math.min(bsSwExtH, bsSwIntH);
  if (sw8 || (nn(eqlLvl) && c < eqlLvl)) eqlLvl = null;
  if (sh8 || (nn(eqhLvl) && c > eqhLvl)) eqhLvl = null;

  const kz = inLkz || inNkz || inSb;

  // Premium / Discount y Optimal Trade Entry (62-79 %) sobre el rango externo
  const pdValid = nn(eSH) && nn(eSL) && eSH > eSL;
  const eqLvl = pdValid ? (eSH + eSL) / 2 : null;
  const rngExt = pdValid ? eSH - eSL : null;
  const discount = pdValid && c < eqLvl, premium = pdValid && c > eqLvl;
  const oteL = pdValid && c <= eSH - 0.62 * rngExt && c >= eSH - 0.79 * rngExt;
  const oteS = pdValid && c >= eSL + 0.62 * rngExt && c <= eSL + 0.79 * rngExt;
  if (eBosU || eChU) { brokenRes = eSH; brokenResBar = i; }
  if (eBosD || eChD) { brokenSup = eSL; brokenSupBar = i; }

  // ── Price Action ──
  const rng = hi - lo, body = Math.abs(c - o);
  const upW = hi - Math.max(o, c), dnW = Math.min(o, c) - lo;
  const pc = i > 0 ? close[i - 1] : c, po = i > 0 ? open[i - 1] : o;
  const bullPin = rng > 0 && dnW >= 0.6 * rng && body <= 0.35 * rng;
  const bearPin = rng > 0 && upW >= 0.6 * rng && body <= 0.35 * rng;
  const bullEng = i > 0 && c > o && pc < po && c >= po && o <= pc && body > Math.abs(pc - po);
  const bearEng = i > 0 && c < o && pc > po && c <= po && o >= pc && body > Math.abs(pc - po);
  const insideB = i > 1 && high[i - 1] < high[i - 2] && low[i - 1] > low[i - 2];
  const insideUp = insideB && c > high[i - 1], insideDn = insideB && c < low[i - 1];
  const bullRej = rng > 0 && dnW >= 0.5 * rng && c >= hl2i;
  const bearRej = rng > 0 && upW >= 0.5 * rng && c <= hl2i;
  const strongUp = c > o && c >= lo + 0.6 * rng, strongDn = c < o && c <= hi - 0.6 * rng;
  mark('dispU', nn(atr) && c > o && body >= dispMult * atr && body >= 0.6 * rng, i);
  mark('dispD', nn(atr) && c < o && body >= dispMult * atr && body >= 0.6 * rng, i);
  const bsDispU = bs('dispU', i), bsDispD = bs('dispD', i);
  const dHigh = dHighA[i], dLow = dLowA[i];
  const boUp = gt(c, dHigh), boDn = lt(c, dLow);
  if (boUp) last.lvlBoUp = dHigh;
  if (boDn) last.lvlBoDn = dLow;
  mark('boUp', boUp, i); mark('boDn', boDn, i);
  const bsBoUp = bs('boUp', i), bsBoDn = bs('boDn', i);
  const fbUp = bsBoUp >= 1 && bsBoUp <= 3 && lt(c, last.lvlBoUp);   // falsa ruptura alcista → bajista
  const fbDn = bsBoDn >= 1 && bsBoDn <= 3 && gt(c, last.lvlBoDn);   // falsa ruptura bajista → alcista

  // ── Zonas BUY / SELL (OB, Breaker, FVG, Oferta/Demanda) ──
  const zoneScore = (z, arr) => {
    let sc = z.kind === 'OB' || z.kind === 'BRK' ? 3 : 2;
    let ov = 0;
    for (const q of arr) if (q.id !== z.id && q.bot <= z.top && q.top >= z.bot) ov++;
    sc += Math.min(ov, 3);
    const mid = (z.top + z.bot) / 2;
    if (pdValid) sc += (z.dir === 1 && mid < eqLvl) || (z.dir === -1 && mid > eqLvl) ? 1 : 0;
    sc += htfDir === z.dir ? 1 : 0;
    sc += z.mitigated ? 0 : 1;
    const tol = 0.3 * (atr ?? 0);
    const near = (k) => nn(k) && k >= z.bot - tol && k <= z.top + tol;
    sc += near(z.dir === 1 ? pdl : pdh) || near(z.dir === 1 ? pwl : pwh) || near(z.dir === 1 ? eSL : eSH) ? 1 : 0;
    return sc;
  };
  // Order Blocks: última vela contraria antes de la ruptura estructural
  if (brkU && nn(atr)) {
    for (let k = 1; k <= obLook && i - k >= 0; k++) {
      if (close[i - k] < open[i - k]) {
        const obBar = i - k;
        if (obBar !== lastBullOb && high[i - k] < c) {
          zSeq++;
          pushZ(buyZ, { id: zSeq, dir: 1, kind: 'OB', top: Math.min(high[i - k], low[i - k] + 1.5 * atr), bot: low[i - k], startBar: obBar, created: i, mitigated: false, alerted: false });
          lastBullOb = obBar;
        }
        break;
      }
    }
  }
  if (brkD && nn(atr)) {
    for (let k = 1; k <= obLook && i - k >= 0; k++) {
      if (close[i - k] > open[i - k]) {
        const obBar = i - k;
        if (obBar !== lastBearOb && low[i - k] > c) {
          zSeq++;
          pushZ(sellZ, { id: zSeq, dir: -1, kind: 'OB', top: high[i - k], bot: Math.max(low[i - k], high[i - k] - 1.5 * atr), startBar: obBar, created: i, mitigated: false, alerted: false });
          lastBearOb = obBar;
        }
        break;
      }
    }
  }
  // Fair Value Gaps (imbalances)
  if (i >= 2 && nn(atr)) {
    if (lo > high[i - 2] && lo - high[i - 2] >= fvgMin * atr && close[i - 1] > open[i - 1]) {
      zSeq++; pushZ(buyZ, { id: zSeq, dir: 1, kind: 'FVG', top: lo, bot: high[i - 2], startBar: i - 2, created: i, mitigated: false, alerted: false });
    }
    if (hi < low[i - 2] && low[i - 2] - hi >= fvgMin * atr && close[i - 1] < open[i - 1]) {
      zSeq++; pushZ(sellZ, { id: zSeq, dir: -1, kind: 'FVG', top: low[i - 2], bot: hi, startBar: i - 2, created: i, mitigated: false, alerted: false });
    }
  }
  // Demanda / Oferta en swings externos confirmados
  if (eSt.newL[i] && nn(atr)) {
    const k = i - swExt, pb = low[k];
    const th = Math.max(Math.min(Math.min(open[k], close[k]) - pb, 0.6 * atr), 0.2 * atr);
    zSeq++; pushZ(buyZ, { id: zSeq, dir: 1, kind: 'SD', top: pb + th, bot: pb, startBar: k, created: i, mitigated: false, alerted: false });
  }
  if (eSt.newH[i] && nn(atr)) {
    const k = i - swExt, pt = high[k];
    const th = Math.max(Math.min(pt - Math.max(open[k], close[k]), 0.6 * atr), 0.2 * atr);
    zSeq++; pushZ(sellZ, { id: zSeq, dir: -1, kind: 'SD', top: pt, bot: pt - th, startBar: k, created: i, mitigated: false, alerted: false });
  }
  // Mantenimiento: caducidad, invalidación (OB → Breaker), mitigación y toque
  let bestBSc = -1, bestBId = 0, bestBBot = null, bestSSc = -1, bestSId = 0, bestSTop = null;
  let zoneAlertBuy = false, zoneAlertSell = false;
  for (let k = buyZ.length - 1; k >= 0; k--) {
    const z = buyZ[k]; let rm = false;
    if (i - z.created > zoneAge) rm = true;
    else if (i > z.created && c < z.bot) {
      rm = true;
      if (z.kind === 'OB') pushZ(sellZ, { id: -z.id, dir: -1, kind: 'BRK', top: z.top, bot: z.bot, startBar: z.startBar, created: i, mitigated: false, alerted: false });
    } else if (i > z.created && lo <= z.top) {
      const sc = zoneScore(z, buyZ);
      if (sc > bestBSc) { bestBSc = sc; bestBId = z.id; bestBBot = z.bot; }
      if (!z.alerted && sc >= 6) { z.alerted = true; zoneAlertBuy = true; }
      z.mitigated = true;
    }
    if (rm) buyZ.splice(k, 1);
  }
  for (let k = sellZ.length - 1; k >= 0; k--) {
    const z = sellZ[k]; let rm = false;
    if (i - z.created > zoneAge) rm = true;
    else if (i > z.created && c > z.top) {
      rm = true;
      if (z.kind === 'OB') pushZ(buyZ, { id: -z.id, dir: 1, kind: 'BRK', top: z.top, bot: z.bot, startBar: z.startBar, created: i, mitigated: false, alerted: false });
    } else if (i > z.created && hi >= z.bot) {
      const sc = zoneScore(z, sellZ);
      if (sc > bestSSc) { bestSSc = sc; bestSId = z.id; bestSTop = z.top; }
      if (!z.alerted && sc >= 6) { z.alerted = true; zoneAlertSell = true; }
      z.mitigated = true;
    }
    if (rm) sellZ.splice(k, 1);
  }
  if (bestBSc >= 0) { tBuyBar = i; tBuyId = bestBId; tBuySc = bestBSc; tBuyBot = bestBBot; }
  if (bestSSc >= 0) { tSellBar = i; tSellId = bestSId; tSellSc = bestSSc; tSellTop = bestSTop; }
  const zBuyRec = i - tBuyBar <= zoneTouch, zSellRec = i - tSellBar <= zoneTouch;

  // ── Stop Loss, Take Profit y R:R ──
  // SL detrás de la estructura (zona, swing o extremo reciente) + margen ATR. Si el ancla queda
  // demasiado lejos usa el extremo reciente. Devuelve [sl, riesgo, válido].
  const fSl = (d, anchor) => {
    if (!nn(atr)) return [null, null, false];
    const ext = d === 1 ? low3[i] : high3[i];
    const baseL = !nn(anchor) ? ext : d === 1 ? Math.min(anchor, ext) : Math.max(anchor, ext);
    let risk = Math.max(Math.abs(c - (baseL - d * slBuf * atr)), minSlAtr * atr);
    if (risk > maxSlAtr * atr && nn(anchor)) risk = Math.max(Math.abs(c - (ext - d * slBuf * atr)), minSlAtr * atr);
    return [c - d * risk, risk, risk <= maxSlAtr * atr && risk > 0];
  };
  const fNear = (cur, lv, d) => {
    const valid = nn(lv) && (d === 1 ? lv > c : lv < c);
    return valid && (!nn(cur) || (d === 1 ? lv < cur : lv > cur)) ? lv : cur;
  };
  // Primer obstáculo estructural (zona contraria fresca, swing externo, PDH/PDL, PWH/PWL)
  const fObst = (d) => {
    let best = null;
    for (const z of d === 1 ? sellZ : buyZ) if (z.kind !== 'FVG' && !z.mitigated) best = fNear(best, d === 1 ? z.bot : z.top, d);
    best = fNear(best, d === 1 ? eSH : eSL, d);
    best = fNear(best, d === 1 ? pdh : pdl, d);
    best = fNear(best, d === 1 ? pwh : pwl, d);
    return best;
  };
  const anchorL = zBuyRec && tBuyBot < c ? tBuyBot : nn(iSL) && iSL < c ? iSL : null;
  const anchorS = zSellRec && tSellTop > c ? tSellTop : nn(iSH) && iSH > c ? iSH : null;
  const [slL, riskL, okRiskL] = fSl(1, anchorL);
  const [slS, riskS, okRiskS] = fSl(-1, anchorS);
  const obsL = fObst(1), obsS = fObst(-1);
  const rrAvL = !nn(obsL) ? 99 : (obsL - c) / riskL;
  const rrAvS = !nn(obsS) ? 99 : (c - obsS) / riskS;
  const [slEL, riskEL, okEL] = fSl(1, nn(iSL) && iSL < c ? iSL : null);
  const [slES, riskES, okES] = fSl(-1, nn(iSH) && iSH > c ? iSH : null);

  // ── Los ocho motores de estrategia ──
  const rsiOk = nn(rsi);
  const e1L = (iTrend === 1 || bsChU <= recentN) && zBuyRec && discount && c > o;
  const e1S = (iTrend === -1 || bsChD <= recentN) && zSellRec && premium && c < o;
  const e2L = kz && bsSwL <= recentN && bsChU <= recentN && bsSwL >= bsChU && (zBuyRec || oteL || discount) && c > o;
  const e2S = kz && bsSwH <= recentN && bsChD <= recentN && bsSwH >= bsChD && (zSellRec || oteS || premium) && c < o;
  const e3L = gt(ema20[i], ema50[i]) && gt(ema50[i], ema200[i]) && gt(c, sma200[i]) && lt(stDir[i], 0) && gt(adx[i], 20) && gt(diP[i], diM[i]) && gt(c, cloudTop[i]) && nn(ema20[i]) && low3[i] <= ema20[i] && c > ema20[i] && c > o;
  const e3S = lt(ema20[i], ema50[i]) && lt(ema50[i], ema200[i]) && lt(c, sma200[i]) && gt(stDir[i], 0) && gt(adx[i], 20) && gt(diM[i], diP[i]) && lt(c, cloudBot[i]) && nn(ema20[i]) && high3[i] >= ema20[i] && c < ema20[i] && c < o;
  const e4L = (xEmaU[i] || xMacdU[i]) && gt(ema9[i], ema20[i]) && gt(c, ema50[i]) && rsiOk && rsi > 50 && rsi < 70 && gt(macdH[i], 0) && (!nn(vwapV[i]) || c > vwapV[i]);
  const e4S = (xEmaD[i] || xMacdD[i]) && lt(ema9[i], ema20[i]) && lt(c, ema50[i]) && rsiOk && rsi < 50 && rsi > 30 && lt(macdH[i], 0) && (!nn(vwapV[i]) || c < vwapV[i]);
  const e5L = sqzRec && boUp && body >= 0.6 * rng && nn(atr) && trA[i] >= 1.2 * atr && c > o;
  const e5S = sqzRec && boDn && body >= 0.6 * rng && nn(atr) && trA[i] >= 1.2 * atr && c < o;
  const e6L = bsSwL <= 1 && (bullPin || bullEng || bullRej) && ((rsiOk && rsi < 45) || bsStochOS <= 5) && c >= hl2i;
  const e6S = bsSwH <= 1 && (bearPin || bearEng || bearRej) && ((rsiOk && rsi > 55) || bsStochOB <= 5) && c <= hl2i;
  const a = atr ?? 0;
  const nearSup = (nn(eSL) && lo <= eSL + 0.5 * a && c > eSL) || (nn(iSL) && lo <= iSL + 0.3 * a && c > iSL) || (nn(pdl) && lo <= pdl + 0.3 * a && c > pdl);
  const nearRes = (nn(eSH) && hi >= eSH - 0.5 * a && c < eSH) || (nn(iSH) && hi >= iSH - 0.3 * a && c < iSH) || (nn(pdh) && hi >= pdh - 0.3 * a && c < pdh);
  const retestL = i - brokenResBar >= 3 && i - brokenResBar <= 20 && nn(brokenRes) && lo <= brokenRes + 0.2 * a && c > brokenRes;
  const retestS = i - brokenSupBar >= 3 && i - brokenSupBar <= 20 && nn(brokenSup) && hi >= brokenSup - 0.2 * a && c < brokenSup;
  const e7L = c > o && ((nearSup && (bullPin || bullEng || insideUp)) || (retestL && (bullPin || bullEng || bullRej)) || fbDn);
  const e7S = c < o && ((nearRes && (bearPin || bearEng || insideDn)) || (retestS && (bearPin || bearEng || bearRej)) || fbUp);
  const e8L = i > 0 && lt(close[i - 1], bb.lower[i - 1]) && gt(c, bb.lower[i]) && lt(rsiMin3[i], 35) && lt(adx[i], 25) && lt(c, bb.middle[i]);
  const e8S = i > 0 && gt(close[i - 1], bb.upper[i - 1]) && lt(c, bb.upper[i]) && gt(rsiMax3[i], 65) && lt(adx[i], 25) && gt(c, bb.middle[i]);
  const eL = [e1L, e2L, e3L, e4L, e5L, e6L, e7L, e8L];
  const eS = [e1S, e2S, e3S, e4S, e5S, e6S, e7S, e8S];
  eL.forEach((v, k) => mark('eL' + k, v, i));
  eS.forEach((v, k) => mark('eS' + k, v, i));
  const bsEL = eL.map((_, k) => bs('eL' + k, i)), bsES = eS.map((_, k) => bs('eS' + k, i));

  // Avanza una operación una vela. 1/3 en TP1, 1/3 en TP2, 1/3 en TP3; tras TP1 el SL pasa a
  // breakeven (opcional). Si en la misma vela se tocan SL y TP se asume primero el SL.
  // Las operaciones del sistema guardan en la memoria su entrada real y cada TP/SL alcanzado (rec.f, rec.x):
  // en las velas ya vistas se repite lo guardado aunque el proveedor mande precios algo distintos al recargar.
  const stepT = (tr) => {
    let h1 = false, h2 = false, h3 = false, hs = false, exitPx = null;
    if (tr.open && i > tr.startBar) {
      if (tr.pend) {
        tr.fill = tr.rec && tr.rec.f !== undefined ? tr.rec.f : o; tr.pend = false;
        if (tr.rec && tr.rec.f === undefined && confirmed && !isFrozen(time[i])) tr.rec.f = tr.fill;
      }
      const ef = tr.fill; // precio real de entrada (la entrada dibujada no cambia)
      const isL = tr.dir === 1;
      const fx = tr.fx && isFrozen(time[i]) ? tr.fx : null;
      if (fx) {
        const e = fx.get(time[i]);
        if (e) { h1 = !!(e[0] & 1); h2 = !!(e[0] & 2); h3 = !!(e[0] & 4); hs = !!(e[0] & 8); exitPx = e[1]; }
      } else if (isL ? lo <= tr.stop : hi >= tr.stop) {
        hs = true;
        exitPx = isL ? Math.min(o, tr.stop) : Math.max(o, tr.stop);
      } else {
        h1 = !tr.hit1 && (isL ? hi >= tr.tp1 : lo <= tr.tp1);
        h2 = !tr.hit2 && (isL ? hi >= tr.tp2 : lo <= tr.tp2);
        h3 = !tr.hit3 && (isL ? hi >= tr.tp3 : lo <= tr.tp3);
        // Peor escenario: si en la MISMA vela del TP1 volvió a la entrada, el resto sale en BE
        if (h1 && moveBE && !h3 && (isL ? lo <= ef : hi >= ef)) { hs = true; exitPx = ef; }
      }
      if (!fx && tr.rec && Array.isArray(tr.rec.x) && confirmed && (h1 || h2 || h3 || hs)) {
        tr.rec.x = tr.rec.x.filter((e) => e[0] !== time[i]);
        tr.rec.x.push([time[i], (h1 ? 1 : 0) | (h2 ? 2 : 0) | (h3 ? 4 : 0) | (hs ? 8 : 0), exitPx]);
      }
      if (h1) { tr.hit1 = true; tr.r += (tr.tp1 - ef) * tr.dir / tr.risk / 3; }
      if (h2) { tr.hit2 = true; tr.r += (tr.tp2 - ef) * tr.dir / tr.risk / 3; }
      if (h3) { tr.hit3 = true; tr.r += (tr.tp3 - ef) * tr.dir / tr.risk / 3; tr.open = false; }
      if (h1 && moveBE && tr.open) tr.stop = ef;
      if (hs) {
        const nh = (tr.hit1 ? 1 : 0) + (tr.hit2 ? 1 : 0);
        tr.r += (3 - nh) / 3 * (exitPx - ef) * tr.dir / tr.risk;
        tr.open = false;
      }
    }
    return { h1, h2, h3, hs, exitPx };
  };
  const newTradeObj = (d, sl, risk, eng, zid, sc) => ({
    dir: d, entry: c, fill: c, sl, risk, tp1: c + d * tp1R * risk, tp2: c + d * tp2R * risk, tp3: c + d * tp3R * risk, stop: sl,
    startBar: i, session: sessId, engine: eng, zoneId: zid, score: sc, hit1: false, hit2: false, hit3: false, open: true, r: 0, pend: nextOpen,
  });

  // Operaciones virtuales de cada estrategia (solo con datos cerrados; nunca se reescriben)
  for (let k = 0; k < 8; k++) {
    const tr = engTr[k];
    if (tr && tr.open) {
      stepT(tr);
      if (!tr.open) { addR(engSt[k], tr.r); reweight(engSt[k]); }
    }
    if (!tr || !tr.open) {
      const d = eL[k] ? 1 : eS[k] ? -1 : 0;
      if (d === 1 && okEL) engTr[k] = newTradeObj(1, slEL, riskEL, k, 0, 0);
      else if (d === -1 && okES) engTr[k] = newTradeObj(-1, slES, riskES, k, 0, 0);
    }
  }

  // ── Gestión de la operación activa del sistema ──
  let evTp1 = false, evTp2 = false, evTp3 = false, evSl = false, evClosed = false;
  const closedT = act;
  if (act && act.open) {
    const ev = stepT(act);
    evTp1 = ev.h1; evTp2 = ev.h2; evTp3 = ev.h3; evSl = ev.hs;
    // Probador de estrategias: un tercio en TP1, otro en TP2 y el resto en TP3 o en el SL/BE
    if (ev.h1) strategy.close(i, { price: act.tp1, fraction: 1 / 3, comment: 'TP1' });
    if (ev.h2) strategy.close(i, { price: act.tp2, fraction: 1 / 3, comment: 'TP2' });
    if (ev.h3) strategy.close(i, { price: act.tp3, comment: 'TP3' });
    else if (ev.hs) strategy.close(i, { price: ev.exitPx, comment: act.stop !== act.sl ? 'Break Even' : 'SL' });
    if (!act.open) {
      evClosed = true;
      addR(sysSt, act.r);
      addR(sessSt[act.session], act.r);
      pipsHist.push(pipsOf(act, act.r));
      pipsTime.push(time[i]);
      if (pipsHist.length > statN) { pipsHist.shift(); pipsTime.shift(); }
    }
  }
  let actOpen = !!act && act.open;

  // ── Puntuación 0-100, confirmación múltiple y modos ──
  // Tendencia superior 20 · Estructura 15 · Zona 15 · Liquidez 10 · Momentum 10 · Price Action 10 ·
  // Volatilidad 5 · R:R 5 · Timing ICT 5 · Rendimiento 5 = 100. Confirmaciones g1-g9 según el modo.
  const fEval = (d) => {
    const isL = d === 1;
    const pT = (b240 === d ? 10 : Math.max(0, (s240[i] ?? 0) * d) / 5 * 5) + (b60 === d ? 7 : Math.max(0, (s60[i] ?? 0) * d) / 5 * 3.5) + ((sD[i] ?? 0) * d > 0 ? 3 : (sD[i] ?? 0) === 0 ? 1.5 : 0);
    const pS = (iTrend === d ? 5 : 0) + (eTrend === d ? 4 : 0) + (b15 === d ? 3 : 0) + ((isL ? bsBrkU : bsBrkD) <= recentN ? 3 : 0);
    const zRec = isL ? zBuyRec : zSellRec;
    const pZ = Math.min(15, (zRec ? Math.min(10, 4 + (isL ? tBuySc : tSellSc) * 0.6) : 0) + ((isL ? discount : premium) ? 3 : 0) + ((isL ? oteL : oteS) ? 2 : 0));
    const bExt = isL ? bsSwExtL : bsSwExtH, bInt = isL ? bsSwIntL : bsSwIntH, rej = isL ? bullRej : bearRej;
    const pL = bExt <= recentN ? 10 : bInt <= recentN ? 7 : rej ? 5 : 0;
    const pM = ((isL ? rsiOk && rsi > 45 && rsi < 70 : rsiOk && rsi < 55 && rsi > 30) ? 3 : 0) + ((isL ? macdUp : macdDn) ? 3 : 0) + ((isL ? stochUp : stochDn) ? 2 : 0) + ((isL ? gt(diP[i], diM[i]) : gt(diM[i], diP[i])) ? 2 : 0);
    const pat = (isL ? bullEng || bullPin : bearEng || bearPin) ? 5 : (isL ? insideUp || bullRej : insideDn || bearRej) ? 3 : 0;
    const pP = Math.min(10, pat + ((isL ? bsDispU : bsDispD) <= 3 ? 3 : 0) + ((isL ? strongUp : strongDn) ? 2 : 0));
    const pV = shockRec || !nn(atrRatio) ? 0 : atrRatio >= 0.7 && atrRatio <= 1.8 ? 5 : atrRatio >= 0.5 && atrRatio <= 2.2 ? 2 : 0;
    const rOk = isL ? okRiskL : okRiskS, rrA = isL ? rrAvL : rrAvS;
    const pR = !rOk ? 0 : rrA >= 3 ? 5 : rrA >= 2 ? 4 : rrA >= 1.5 ? 2 : rrA >= 1 ? 1 : 0;
    const pI = (inLkz || inNkz ? 3 : inLon || inNy ? 1 : 0) + (inSb ? 2 : 0);
    let cnt = 0, wBest = 0, best = -1;
    for (let k = 0; k < 8; k++) {
      if ((isL ? bsEL[k] : bsES[k]) <= 2) {
        cnt++;
        const w = useAdaptive ? engSt[k].w : 1;
        if (w > wBest) { wBest = w; best = k; }
      }
    }
    const pF = cnt === 0 ? 0 : Math.min(5, 2.5 * wBest + 1 * (cnt - 1));
    const score = Math.min(100, pT + pS + pZ + pL + pM + pP + pV + pR + pI + pF);
    const chRec = (isL ? bsChU : bsChD) <= recentN;
    const swRec = Math.min(bExt, bInt) <= recentN;
    const g1 = !useHtfFilter || (!htfContra && (modeId === 0 ? (b240 === d && b60 === d)
      : modeId === 1 ? (b240 !== -d && b60 !== -d && (b240 === d || b60 === d || (chRec && swRec)))
      : (qualId === 2 ? (b240 === d && b60 === d) : qualId === 1 ? (b240 !== -d && b60 !== -d && (b240 === d || b60 === d)) : (!(b240 === -d && b60 === -d) || (chRec && swRec)))));
    const g2 = modeId === 0 ? (iTrend === d && eTrend !== -d) : modeId === 1 ? iTrend === d : (iTrend === d || chRec);
    const g3 = zRec || (modeId === 2 && ((isL ? bsEL[4] : bsES[4]) <= 2 || (isL ? discount : premium)));
    const g4 = swRec || rej || modeId === 2;
    const g5 = pM >= momMin;
    const g6 = !confirmCandle || (isL ? c > o && c >= hl2i : c < o && c <= hl2i);
    const g7 = !useVolFilter || (nn(atrRatio) && atrRatio >= volLo && atrRatio <= volHi && !shockRec && (modeId !== 0 || !lateral));
    const g8 = rOk && rrA >= minRR;
    const g9 = cnt >= 1 && (isL ? bsChD : bsChU) > 3 && (isL ? !rsiOk || rsi < 75 : !rsiOk || rsi > 25);
    const g = [g1, g2, g3, g4, g5, g6, g7, g8, g9];
    return { score, g, ok: g.every(Boolean), best, parts: [pT, pS, pZ, pL, pM, pP, pV, pR, pI, pF] };
  };
  const evL = fEval(1), evS = fEval(-1);

  // Señal final: cierre de vela, filtros, sin operación abierta y sin repetir en la misma zona
  const barOk = !antiRepaint || confirmed;
  const baseOk = barOk && sessOk && newsOk && !actOpen && nn(atr);
  const repL = lastSigDir === 1 && tBuyId === lastSigZone && lastBrkUBar <= lastSigBar;
  const repS = lastSigDir === -1 && tSellId === lastSigZone && lastBrkDBar <= lastSigBar;
  let sigL = baseOk && evL.ok && evL.score >= minScore && !repL;
  let sigS = baseOk && evS.ok && evS.score >= minScore && !repS;
  if (sigL && sigS) { const l = evL.score > evS.score, s = evS.score > evL.score; sigL = l; sigS = s; }
  // Velas ya vistas y cerradas: manda lo guardado (ni señales nuevas ni niveles distintos)
  if (sigL && !xfOk(i, 1)) sigL = false;
  if (sigS && !xfOk(i, -1)) sigS = false;
  const frozenBar = isFrozen(time[i]);
  const fz = frozenBar ? frozenSig.get(time[i]) : undefined;
  if (frozenBar) { sigL = !!fz && fz.d === 1; sigS = !!fz && fz.d === -1; }
  const newTrade = sigL || sigS;
  if (newTrade) {
    const d = sigL ? 1 : -1;
    if (fz && act && act.open) {
      // la operación recalculada no existía cuando se dio la señal guardada: se descarta
      if (act.d) Object.values(act.d).forEach((h) => h && h.delete());
      const k = hist.indexOf(act); if (k >= 0) hist.splice(k, 1);
      act.open = false;
    }
    const sc = fz ? fz.sc : d === 1 ? evL.score : evS.score;
    act = newTradeObj(d, d === 1 ? slL : slS, d === 1 ? riskL : riskS, d === 1 ? evL.best : evS.best, d === 1 ? tBuyId : tSellId, sc);
    if (fz) {
      Object.assign(act, { entry: fz.e, fill: fz.e, sl: fz.sl, stop: fz.sl, risk: fz.risk, tp1: fz.tp1, tp2: fz.tp2, tp3: fz.tp3, engine: fz.eng, zoneId: fz.zid, rec: fz });
      if (Array.isArray(fz.x)) act.fx = new Map(fz.x.map((e) => [e[0], [e[1], e[2]]]));
    } else if (mem && confirmed) {
      act.rec = { t: time[i], c, d, e: act.entry, sl: act.sl, risk: act.risk, tp1: act.tp1, tp2: act.tp2, tp3: act.tp3, sc, eng: act.engine, zid: act.zoneId, x: [] };
      mem.sig.push(act.rec);
    }
    lastSigDir = d; lastSigZone = act.zoneId; lastSigBar = i; lastSigTime = time[i]; nSignals++;
    actOpen = true;
    strategy.entry(i, d === 1 ? 'long' : 'short', { sl: act.sl, tp: act.tp3, nextOpen, comment: (d === 1 ? 'Compra ' : 'Venta ') + fmt(sc, '#') });
    plEntry[i] = act.entry; plSl[i] = act.sl; plTp[i] = tpMain(act); plScore[i] = sc;
    condL[i] = sigL; condS[i] = sigS; condP[i] = sc >= 90;
  }

  // ── Dibujo de las operaciones ──
  if (newTrade) {
    if (showTrade) {
      const t2 = act, col = t2.dir === 1 ? cBuy : cSell, r = i + zoneExt;
      t2.d = {
        bRisk: box.new({ left: i, top: Math.max(t2.entry, t2.sl), right: r, bottom: Math.min(t2.entry, t2.sl), borderColor: null, bgColor: color.new(C_SL, 85) }),
        bReward: box.new({ left: i, top: Math.max(t2.entry, t2.tp3), right: r, bottom: Math.min(t2.entry, t2.tp3), borderColor: null, bgColor: color.new(C_TP, 88) }),
        lEntry: line.new({ x1: i, y1: t2.entry, x2: r, y2: t2.entry, color: '#b2b5be', width: 2 }),
        lSl: line.new({ x1: i, y1: t2.sl, x2: r, y2: t2.sl, color: C_SL, width: 2 }),
        lTp1: line.new({ x1: i, y1: t2.tp1, x2: r, y2: t2.tp1, color: color.new(C_TP, 10), width: mainTp === 'TP1' ? 2 : 1 }),
        lTp2: line.new({ x1: i, y1: t2.tp2, x2: r, y2: t2.tp2, color: color.new(C_TP, 10), width: mainTp === 'TP2' ? 2 : 1 }),
        lTp3: line.new({ x1: i, y1: t2.tp3, x2: r, y2: t2.tp3, color: color.new(C_TP, 10), width: mainTp === 'TP3' ? 2 : 1 }),
        lb: label.new({ x: i, y: t2.dir === 1 ? lo : hi, text: (t2.dir === 1 ? '▲ BUY ' : '▼ SELL ') + fmt(t2.score, '#'), style: t2.dir === 1 ? 'up' : 'down', color: col, textColor: color.white, size: 'small' }),
        lbExit: null,
      };
    }
    hist.push(act);
    while (hist.length > histN + 1) {
      const old = hist.shift();
      if (old.d) Object.values(old.d).forEach((h) => h && h.delete());
    }
  }
  const setRight = (tr, r) => {
    if (!tr || !tr.d) return;
    tr.d.bRisk.right = r; tr.d.bReward.right = r;
    for (const k of ['lEntry', 'lSl', 'lTp1', 'lTp2', 'lTp3']) tr.d[k].x2 = r;
  };
  if (evClosed) {
    setRight(closedT, i);
    if (showTrade && closedT.d) {
      // Etiqueta de cierre con el resultado en R (verde si gana, rojo si pierde)
      const bySl = evSl;
      const res = bySl ? (closedT.stop !== closedT.sl ? 'BE' : 'SL') : 'TP3';
      const hits = bySl ? (closedT.hit1 ? ' TP1✓' : '') + (closedT.hit2 ? ' TP2✓' : '') : '';
      const cc = closedT.r > 0.001 ? C_TP : closedT.r < -0.001 ? C_SL : '#9598a1';
      closedT.d.lbExit = label.new({ x: i, y: bySl ? closedT.stop : closedT.tp3, text: res + hits + ' · Total ' + fPips(pipsOf(closedT, closedT.r)) + ' · ' + (closedT.r >= 0 ? '+' : '') + fmt(closedT.r, '#.##') + 'R',
        style: closedT.dir === 1 ? (bySl ? 'up' : 'down') : (bySl ? 'down' : 'up'), color: color.new(cc, 10), textColor: color.white, size: 'tiny' });
    }
  }
  // Marcas de TP1 / TP2 alcanzados (un tercio cerrado en cada uno) con sus pips
  if (showTrade && closedT && closedT.d && (evTp1 || evTp2) && !evTp3) {
    const tps = [];
    if (evTp1) tps.push(['TP1', closedT.tp1]);
    if (evTp2) tps.push(['TP2', closedT.tp2]);
    for (const [nm, px] of tps) {
      const pp = (px - closedT.fill) * closedT.dir / 0.10;
      closedT.d['lb' + nm] = label.new({ x: i, y: px, text: nm + ' ✓ ' + fPips(pp) + ' (1/3)', style: closedT.dir === 1 ? 'down' : 'up',
        color: color.new(C_TP, 25), textColor: color.white, size: 'tiny' });
    }
  }
  // El dibujo queda quieto donde salió la señal; solo se alarga si la operación sigue abierta
  // más allá de su extensión (para que las líneas lleguen hasta el precio actual).
  if (actOpen && !newTrade) setRight(act, Math.max(act.startBar + zoneExt, i));

  // ── Alertas (una por evento y vela cerrada) ──
  if (confirmed) {
    const tick = syminfo.ticker, per = timeframe.period;
    const fMsg = (ev, d, en, sl, tp, sc) => 'XAU PRO · ' + ev + ' | ' + tick + ' ' + per + ' | Dirección: ' + (d === 1 ? 'BUY' : 'SELL') + ' | Entrada: ' + mt(en) + ' | SL: ' + mt(sl) + ' | TP: ' + mt(tp) + ' | Puntuación: ' + fmt(sc, '#') + '/100';
    const fInfo = (ev) => 'XAU PRO · ' + ev + ' | ' + tick + ' ' + per + ' | Precio: ' + mt(c);
    const al = (m) => alert(m, { index: i, freq: 'close' });
    if (newTrade && alSignal) al(fMsg(act.dir === 1 ? 'SEÑAL BUY' : 'SEÑAL SELL', act.dir, act.entry, act.sl, tpMain(act), act.score));
    if (newTrade && alPremium && act.score >= 90) al(fMsg('SEÑAL PREMIUM', act.dir, act.entry, act.sl, tpMain(act), act.score));
    if (alZone && zoneAlertBuy) al(fInfo('Entrada en zona de COMPRA'));
    if (alZone && zoneAlertSell) al(fInfo('Entrada en zona de VENTA'));
    if (alStruct && (eBosU || eBosD)) al(fInfo(eBosU ? 'BOS alcista' : 'BOS bajista'));
    if (alStruct && (eChU || eChD)) al(fInfo(eChU ? 'CHoCH alcista' : 'CHoCH bajista'));
    if (alSweep && (swExtL || swExtH)) al(fInfo(swExtL ? 'Liquidity Sweep de mínimos' : 'Liquidity Sweep de máximos'));
    const tt = closedT;
    if (alTrade && tt && (evTp1 || evTp2 || evTp3 || evSl)) {
      if (evTp1) al(fMsg('TP1 alcanzado', tt.dir, tt.entry, tt.sl, tt.tp1, tt.score));
      if (evTp2) al(fMsg('TP2 alcanzado', tt.dir, tt.entry, tt.sl, tt.tp2, tt.score));
      if (evTp3) al(fMsg('TP3 alcanzado', tt.dir, tt.entry, tt.sl, tt.tp3, tt.score));
      if (evSl) al(fMsg(tt.stop !== tt.sl ? 'SL en breakeven alcanzado' : 'SL alcanzado', tt.dir, tt.entry, tt.sl, tpMain(tt), tt.score));
    }
    if (alTrend && prevTrendState !== null && trendState !== prevTrendState)
      al(fInfo('Cambio de tendencia: ' + (trendState === 1 ? 'ALCISTA' : trendState === -1 ? 'BAJISTA' : 'NEUTRAL')));
  }
  prevTrendState = trendState;

  if (i === n - 1) {
    L = { i, b15, b60, b240, trendState, htfContra, sessOk, newsOk, evL, evS, actOpen, eTrend, atrR: atrRatio,
      zs: new Map([...buyZ, ...sellZ].map((z) => [z, zoneScore(z, z.dir === 1 ? buyZ : sellZ)])) };
  }
}

// Rango de velas cerradas ya calculado: en adelante sus señales quedan fijas
if (mem && n > 0) {
  const lastConf = barstate.isconfirmed(n - 1) ? n - 1 : n - 2;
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
  mem.sig = mem.sig.filter((g) => g.t >= time[0]).slice(-400);
}

// ───────────────────────── ZONAS Y NIVELES (última vela) ─────────────────────────
if (n > 0) {
  const li = n - 1;
  // puntuación de confluencia calculada con los valores de la última vela
  const zScoreLast = (z) => (L && L.zs.has(z) ? L.zs.get(z) : 0);
  const drawTop = (arr, m) => {
    const idx = arr.map((z, k) => [zScoreLast(z) + z.created / 1e7, k]).sort((x, y) => y[0] - x[0]);
    for (let j = 0; j < Math.min(m, idx.length); j++) {
      const z = arr[idx[j][1]];
      const base = z.dir === 1 ? cBuy : cSell;
      const tr = z.mitigated ? 94 : j === 0 ? 82 : 88;
      const nm = z.kind === 'SD' ? (z.dir === 1 ? 'Demanda' : 'Oferta') : z.kind === 'BRK' ? 'Breaker' : z.kind;
      box.new({ left: Math.max(z.startBar, li - 150), top: z.top, right: li + zoneExt, bottom: z.bot, borderColor: color.new(base, z.mitigated ? 92 : 75), borderWidth: 1,
        bgColor: color.new(base, tr), text: nm, textSize: 'tiny', textColor: color.new(base, z.mitigated ? 70 : 35), textHAlign: 'right', textVAlign: 'center' });
    }
  };
  if (showZones) { drawTop(buyZ, 3); drawTop(sellZ, 3); }
  // Etiquetas de precio al final de las líneas de la operación (fijas, no siguen a la última vela)
  const lvX = act ? Math.max(act.startBar + zoneExt, li) : li;
  const level = (y, txt, col) => {
    if (!nn(y)) return;
    label.new({ x: lvX, y, text: txt, style: 'left', color: color.new(col, 100), textColor: color.new(col, 20), size: 'tiny' });
  };
  if (showTrade && act && act.open) {
    const dP = (y) => fmt(Math.abs(y - act.entry) / 0.10, '#');
    level(act.entry, 'Entrada ' + mt(act.entry), '#9598a1');
    level(act.sl, 'SL ' + mt(act.sl) + ' · −' + dP(act.sl) + ' p', cSell);
    level(tpMain(act), mainTp + ' ' + mt(tpMain(act)) + ' · +' + dP(tpMain(act)) + ' p', cBuy);
  }
}

// Valores ocultos (para alertas y para consultarlos)
plot(plEntry, { title: 'Entrada', display: false });
plot(plSl, { title: 'SL', display: false });
plot(plTp, { title: 'TP', display: false });
plot(plScore, { title: 'Puntuación', display: false });
for (let i = 0; i < n; i++) {
  if (condL[i]) marker(i, { position: 'below', shape: 'arrowUp', color: cBuy, text: '' });
  if (condS[i]) marker(i, { position: 'above', shape: 'arrowDown', color: cSell, text: '' });
}
alertcondition('XAU PRO · BUY', condL, 'XAU PRO BUY ' + syminfo.ticker + ' ' + timeframe.period);
alertcondition('XAU PRO · SELL', condS, 'XAU PRO SELL ' + syminfo.ticker + ' ' + timeframe.period);
alertcondition('XAU PRO · Premium', condP, 'XAU PRO SEÑAL PREMIUM ' + syminfo.ticker + ' ' + timeframe.period);

// ───────────────────────── DASHBOARD Y PANEL ESTADÍSTICO ─────────────────────────
const C_BG = color.new('#1e222d', 20), C_KEY = '#9598a1', C_VAL = '#d1d4dc', C_NEU = '#b2b5be';
const tsz = txtSizeIn === 'Diminuto' ? 'tiny' : txtSizeIn === 'Normal' ? 'normal' : 'small';
const arrow = (b) => (b === 1 ? '▲' : b === -1 ? '▼' : '•');
if (showDash && L) {
  const dash = table.new(fPos(dashPosIn), { bgColor: C_BG, frameColor: color.new('#5d606b', 70) });
  let r = 0;
  const row = (k, v, vc) => { dash.cell(0, r, k, { color: C_KEY, size: tsz, align: 'left' }); dash.cell(1, r, v, { color: vc, size: tsz, align: 'right' }); r++; };
  const li = L.i;
  const bestIsL = L.evL.score >= L.evS.score;
  const ev = bestIsL ? L.evL : L.evS;
  const scB = ev.score;
  let dirTxt = 'WAIT', dirCol = C_NEU;
  if (L.actOpen) { dirTxt = act.dir === 1 ? 'BUY' : 'SELL'; dirCol = act.dir === 1 ? cBuy : cSell; }
  else dirTxt = useHtfFilter && L.htfContra ? 'WAIT · TF en conflicto' : !L.sessOk ? 'WAIT · fuera de sesión' : !L.newsOk ? 'WAIT · noticias' : !ev.g[6] ? 'WAIT · volatilidad' : scB >= minScore && !ev.g[7] ? 'NO OPERAR · R:R' : scB < minScore ? 'WAIT' : !ev.ok ? 'WAIT · confirmaciones' : 'WAIT';
  const trTxt = L.trendState === 1 ? 'ALCISTA' : L.trendState === -1 ? 'BAJISTA' : 'NEUTRAL';
  const trCol = L.trendState === 1 ? cBuy : L.trendState === -1 ? cSell : C_NEU;
  const shownSc = L.actOpen ? act.score : scB;
  const engIdx = L.actOpen ? act.engine : ev.best;
  const sC = (gt(close[li], ema50[li]) ? 1 : -1) + (gt(ema50[li], ema200[li]) ? 1 : -1) + (lt(stDir[li], 0) ? 1 : -1) + (gt(diP[li], diM[li]) ? 1 : -1) + L.eTrend;
  const tfTxt = tfName(timeframe.seconds) + arrow(fDir(sC)) + ' ' + tfName(effTf(tfConfIn)) + arrow(L.b15) + ' ' + tfName(effTf(tfMidIn)) + arrow(L.b60) + ' ' + tfName(effTf(tfMainIn)) + arrow(L.b240);
  dash.cell(0, r, isGold ? 'XAUUSD PRO' : '⚠ Optimizado para XAUUSD', { color: isGold ? C_VAL : color.orange, size: tsz, align: 'left' });
  dash.cell(1, r, '', { size: tsz }); r++;
  row('Tendencia', trTxt, trCol);
  row('Dirección', dirTxt, dirCol);
  row('Calidad', fmt(shownSc, '#') + '/100 · ' + fClass(shownSc), shownSc >= minScore ? (L.actOpen && act.dir === -1 ? cSell : cBuy) : C_VAL);
  row('Modo', modeIn + ' (≥' + fmt(minScore, '#') + ')', C_VAL);
  row('Última señal', lastSigTime === null ? 'ninguna en el historial' : formatTime(lastSigTime, 'dd/MM HH:mm', tz) + ' NY · ' + nSignals + ' en total', C_VAL);
  row('Temporalidades', tfTxt, C_VAL);
  row('Estrategia', engIdx >= 0 ? ENG[engIdx] : '—', C_VAL);
  row('Entrada', L.actOpen ? mt(act.entry) : '—', C_VAL);
  row('SL', L.actOpen ? mt(act.sl) + (act.stop !== act.sl ? ' · en BE' : '') : '—', L.actOpen ? cSell : C_VAL);
  row('TP', L.actOpen ? mt(tpMain(act)) : '—', L.actOpen ? cBuy : C_VAL);
  row('Riesgo/beneficio', L.actOpen ? '1:' + fmt(Math.abs(tpMain(act) - act.entry) / act.risk, '#.#') : 'mín. 1:' + fmt(minRR, '#.#'), C_VAL);
  if (L.actOpen) row('TP1 · TP3', mt(act.tp1) + (act.hit1 ? ' ✓' : '') + ' · ' + mt(act.tp3), C_NEU);
  if (L.actOpen) {
    // Resultado en curso: tercios ya cerrados + lo que queda abierto al precio actual (menos el spread)
    const nh = (act.hit1 ? 1 : 0) + (act.hit2 ? 1 : 0);
    const rNow = act.r + (act.pend ? 0 : (3 - nh) / 3 * (close[li] - act.fill) * act.dir / act.risk);
    const pNow = pipsOf(act, rNow);
    row('Resultado en curso', fPips(pNow) + ' · ' + (rNow >= 0 ? '+' : '') + fmt(rNow, '#.##') + 'R', pNow >= 0 ? cBuy : cSell);
  }
  // Resultados del sistema en pips (cada operación: TP1/TP2/TP3 por tercios, menos el spread)
  const nP = pipsHist.length; let wP = 0, gP = 0, lP = 0;
  for (const p of pipsHist) { if (p > 0) { wP++; gP += p; } else lP += p; }
  const desde = nP > 0 ? ' (desde ' + formatTime(pipsTime[0], 'dd/MM', tz) + ')' : '';
  const netP = gP + lP, pfP = lP < 0 ? gP / Math.abs(lP) : null;
  // Pips de hoy y de los últimos 7 días (operaciones cerradas, hora de Nueva York)
  const today = formatTime(time[li], 'yyyy-MM-dd', tz);
  let pDay = 0, nDay = 0, pWeek = 0, nWeek = 0;
  pipsHist.forEach((p, k) => {
    if (formatTime(pipsTime[k], 'yyyy-MM-dd', tz) === today) { pDay += p; nDay++; }
    if (pipsTime[k] > time[li] - 7 * 86400) { pWeek += p; nWeek++; }
  });
  row('Pips hoy', nDay > 0 ? fPips(pDay) + ' · ' + nDay + ' ops' : '—', nDay === 0 ? C_VAL : pDay >= 0 ? cBuy : cSell);
  row('Pips 7 días', nWeek > 0 ? fPips(pWeek) + ' · ' + nWeek + ' ops' : '—', nWeek === 0 ? C_VAL : pWeek >= 0 ? cBuy : cSell);
  row('Últ. ' + nP + ' ops' + desde, wP + ' ganadoras / ' + (nP - wP) + ' perdedoras', C_VAL);
  row('Winrate (simulado)', nP > 0 ? fmt(100 * wP / nP, '#.0') + ' %' : 'Sin datos', color.yellow);
  row('Pips netos (−' + fmt(spreadPip, '#.#') + ' spread/op)', nP > 0 ? (netP >= 0 ? '+' : '') + fmt(netP, '#') + '  (+' + fmt(gP, '#') + ' / ' + fmt(lP, '#') + ')' : '—', netP >= 0 ? cBuy : cSell);
  row('Profit factor · media/op', nP > 0 ? (pfP === null ? '∞' : fmt(pfP, '#.00')) + '  ·  ' + (netP >= 0 ? '+' : '') + fmt(netP / nP, '#.0') + ' pips' : '—', pfP === null || pfP >= 1 ? cBuy : cSell);
  if (showBreak) {
    const p = ev.parts;
    row('─ Desglose ' + (bestIsL ? 'BUY' : 'SELL'), fmt(ev.score, '#') + '/100', C_NEU);
    row('Tendencia superior', fmt(p[0], '#.#') + '/20', C_VAL);
    row('Estructura', fmt(p[1], '#') + '/15', C_VAL);
    row('Zona', fmt(p[2], '#.#') + '/15', C_VAL);
    row('Liquidez', fmt(p[3], '#') + '/10', C_VAL);
    row('Momentum', fmt(p[4], '#') + '/10', C_VAL);
    row('Price Action', fmt(p[5], '#') + '/10', C_VAL);
    row('Volatilidad', fmt(p[6], '#') + '/5', C_VAL);
    row('R:R', fmt(p[7], '#') + '/5', C_VAL);
    row('Timing ICT', fmt(p[8], '#') + '/5', C_VAL);
    row('Rendimiento', fmt(p[9], '#.#') + '/5', C_VAL);
    const gn = ['1 Tendencia superior', '2 Estructura', '3 Zona', '4 Barrido / rechazo', '5 Momentum', '6 Vela', '7 Volatilidad', '8 Riesgo/beneficio', '9 Sin contradicciones'];
    gn.forEach((name, k) => row(name, ev.g[k] ? '✓' : '✗', ev.g[k] ? cBuy : cSell));
  }
}
if (showStats && n > 0) {
  const st = table.new(fPos(statPosIn), { bgColor: C_BG, frameColor: color.new('#5d606b', 70) });
  const hd = ['Estrategia (' + tfName(timeframe.seconds) + ')', 'Ops', 'WR', 'PF', 'Exp R', 'DD R', 'Peso'];
  hd.forEach((h, k) => st.cell(k, 0, h, { color: C_NEU, size: 'tiny' }));
  let r = 1;
  const statRow = (name, s, showW) => {
    const m = metrics(s);
    st.cell(0, r, name, { color: C_KEY, size: 'tiny', align: 'left' });
    st.cell(1, r, m.n + (s.nAll > m.n ? '/' + s.nAll : ''), { color: C_VAL, size: 'tiny' });
    st.cell(2, r, fNum(m.wr, '#') + (nn(m.wr) ? '%' : ''), { color: C_VAL, size: 'tiny' });
    st.cell(3, r, fNum(m.pf, '#.##'), { color: (m.pf ?? 0) >= 1 ? cBuy : C_VAL, size: 'tiny' });
    st.cell(4, r, fNum(m.ex, '#.##'), { color: (m.ex ?? 0) > 0 ? cBuy : (m.ex ?? 0) < 0 ? cSell : C_VAL, size: 'tiny' });
    st.cell(5, r, m.n > 0 ? fmt(m.dd, '#.#') : '—', { color: C_VAL, size: 'tiny' });
    st.cell(6, r, showW ? fmt(s.w, '#.##') : ' ', { color: C_NEU, size: 'tiny' });
    r++;
  };
  for (let k = 0; k < 8; k++) statRow(ENG[k], engSt[k], useAdaptive);
  statRow('SISTEMA', sysSt, false);
  for (let k = 0; k < 5; k++) statRow('· ' + SESS[k], sessSt[k], false);
}
`;
