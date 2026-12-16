/**
 * «XAUUSD EMA RSI ADX» de Rubén, portado de Pine Script v6 a la API de scripts de Atalaya.
 * Mismo comportamiento que en TradingView: inputs y grupos, EMAs, señales con etiquetas,
 * cajas y líneas de SL/TP1/TP2, seguimiento de la operación (BE, trailing, piramidación),
 * filtros multitemporalidad sin repintado, liquidez y zonas H4, OB de H1, panel y avisos.
 */
export const XAU_EMA_RSI_ADX = String.raw`// ============================================================================
//  XAUUSD EMA + RSI + ADX — Pullback a la EMA 20 con gestión ATR
//  Gráfico pensado: XAUUSD (1 pip = 0.10 en el precio)
//  Indicador visual + alertas. No es un consejo de inversión.
//  Portado de Pine Script v6. Para los avisos al móvil: crea una alerta de
//  indicador con la condición «Cualquier llamada a alert()».
// ============================================================================

// ───────────────────────── 1. INPUTS ─────────────────────────
const G_EST = 'Parámetros de estrategia';
const emaFastLen  = input('EMA Rápida', 20, { min: 1, type: 'int', group: G_EST });
const emaSlowLen  = input('EMA Lenta', 50, { min: 1, type: 'int', group: G_EST });
const emaMacroLen = input('EMA Tendencia Macro', 200, { min: 1, type: 'int', group: G_EST });
const rsiLen      = input('RSI', 14, { min: 1, type: 'int', group: G_EST });
const adxLen      = input('ADX', 14, { min: 1, type: 'int', group: G_EST });
const atrLen      = input('ATR', 14, { min: 1, type: 'int', group: G_EST });
const adxMin      = input('ADX mínimo', 20.0, { step: 0.5, group: G_EST });
const rsiBuyMin   = input('RSI compra: mínimo', 52.0, { group: G_EST });
const rsiBuyMax   = input('RSI compra: máximo', 70.0, { group: G_EST });
const rsiSellMin  = input('RSI venta: mínimo', 30.0, { group: G_EST });
const rsiSellMax  = input('RSI venta: máximo', 48.0, { group: G_EST });

const G_RIE = 'Gestión de riesgo';
const slAtrMult   = input('Multiplicador ATR para SL', 1.5, { min: 0.1, step: 0.1, group: G_RIE });
const tp1Extra    = input('Pips extra para TP1 sobre el SL', 20.0, { min: 0, step: 1, group: G_RIE });
const tp2Mult     = input('Multiplicador TP2 (x distancia SL)', 2.0, { min: 0.1, step: 0.1, group: G_RIE });
const beEarly     = input('Mover SL a Break Even al ir ganando (pips)', false, { group: G_RIE, inline: 'be' });
const beEarlyPips = input('Pips para el Break Even', 60.0, { min: 1, step: 5, group: G_RIE, inline: 'be' });
// XAUUSD: 1 pip = 0.10 en el precio (3.50 $ de movimiento = 35 pips). Fijo, no editable.
const pipSize = 0.10;
const spreadPips  = input('Coste de spread por operación cerrada (pips)', 2.0, { min: 0, step: 0.5, group: G_RIE });
const entryNext   = input('Simular entrada en la apertura de la vela siguiente (más realista)', true, { group: G_RIE });

const G_FIL = 'Filtros operativos';
const useSession  = input('Operar solo Londres + Nueva York (08:00-17:00 UTC)', false, { group: G_FIL });
// REGLA: nunca ir contra el mercado. Además de la tendencia del gráfico, exige la del marco mayor.
const htfMode     = input('Tendencia del marco mayor (nunca en contra)', 'H4', { options: ['15m', '30m', 'H1', 'H2', 'H3', 'H4', 'H6', 'H8', 'H12', 'D1', 'W1', 'Desactivado'], group: G_FIL });
const htfFlex     = input('Flexible: operar también con el marco mayor NEUTRAL (nunca en contra)', false, { group: G_FIL });
const useBreak    = input('Entrada extra por RUPTURA de la EMA 200 (ADX > mínimo y subiendo)', false, { group: G_FIL });
const useNews     = input('Evitar franjas de noticias (hora UTC, todos los días)', false, { group: G_FIL });
const newsSess1   = input('Franja 1: datos EE. UU. (13:30 UTC invierno / 12:30 verano)', '1320-1400', { type: 'session', group: G_FIL });
const newsSess2   = input('Franja 2: FOMC (19:00 UTC invierno / 18:00 verano)', '1850-1930', { type: 'session', group: G_FIL });

// Mejoras opcionales: todas APAGADAS por defecto (activa las que quieras probar)
const G_OPT = 'Mejoras opcionales';
const useH1       = input('1) EMA 200 de H1 a favor', false, { group: G_OPT });
const useSlope    = input('2) Pendiente de la EMA 50 a favor', false, { group: G_OPT, inline: 'slope' });
const slopeBars   = input('velas', 5, { min: 1, type: 'int', group: G_OPT, inline: 'slope' });
const useMaxDist  = input('3) Distancia máx. a la EMA 20 (x ATR)', false, { group: G_OPT, inline: 'dist' });
const maxDistAtr  = input('Distancia (x ATR)', 1.0, { min: 0.1, step: 0.1, group: G_OPT, inline: 'dist' });
const useSlCap    = input('4) Tope del SL (pips): no opera si lo supera', false, { group: G_OPT, inline: 'cap' });
const slCapPips   = input('Tope (pips)', 70.0, { min: 1, step: 1, group: G_OPT, inline: 'cap' });
const showLot     = input('5) Lote en el panel y en la etiqueta', false, { group: G_OPT });
const capital     = input('Capital de la cuenta ($)', 10000.0, { min: 1, group: G_OPT });
const riskPct     = input('Riesgo por operación (%)', 1.0, { min: 0.01, step: 0.1, group: G_OPT });
const ozPerLot    = input('Onzas por lote (OANDA/MT: 100)', 100.0, { min: 0.01, group: G_OPT });
const useTrail    = input('6) Trailing stop tras TP1 (TP2 ya no cierra)', false, { group: G_OPT });
const useDi       = input('7) Dirección del ADX a favor (DI+ > DI− en compras, al revés en ventas)', false, { group: G_OPT });
const useCandle   = input('8) Vela de señal fuerte (a favor y cierre en la mitad buena de su rango)', false, { group: G_OPT });

// Grandes movimientos: todo APAGADO por defecto, el comportamiento normal no cambia
const G_BIG = 'Grandes movimientos';
const partialPct    = input('A) % a cerrar en TP1 (0 = no indicar)', 50.0, { min: 0, max: 100, step: 5, group: G_BIG });
const trailMode     = input('B) Tipo de trailing (opción 6)', 'EMA 20', { options: ['EMA 20', 'ATR'], group: G_BIG });
const trailAtrMult  = input('Multiplicador ATR del trailing', 2.0, { min: 0.1, step: 0.1, group: G_BIG });
const useStrongTp2  = input('C) TP2 más lejano si la tendencia es fuerte: ADX ≥', false, { group: G_BIG, inline: 'strong' });
const adxStrong     = input('ADX fuerte', 30.0, { min: 1, step: 1, group: G_BIG, inline: 'strong' });
const tp2StrongMult = input('TP2 en tendencia fuerte (x distancia SL)', 3.5, { min: 0.1, step: 0.1, group: G_BIG });
const usePyr        = input('D) Piramidar: avisar para añadir en nuevos pullbacks tras TP1', false, { group: G_BIG });
const maxAdds       = input('Máximo de añadidos por operación', 2, { min: 1, type: 'int', group: G_BIG });

// Liquidez y zonas fuertes de H4: todo APAGADO por defecto
const G_H4 = 'Liquidez y zonas H4';
const showLiq     = input('Mostrar liquidez H4 (máximos/mínimos sin barrer)', false, { group: G_H4 });
const liqLen      = input('Fuerza del pivote H4 (velas a cada lado)', 3, { min: 1, type: 'int', group: G_H4 });
const showZones   = input('Mostrar zonas fuertes de compra/venta H4', false, { group: G_H4 });
const zoneImpulse = input('Impulso mínimo de la vela H4 (x ATR H4)', 1.5, { min: 0.5, step: 0.1, group: G_H4 });
const avoidLevels = input('No entrar si hay zona/liquidez H4 en contra antes del TP1', false, { group: G_H4 });
const tp2ToLevel  = input('TP2 en la próxima zona/liquidez H4 (si llega antes)', false, { group: G_H4 });
const levelBuf    = input('Margen antes del nivel (pips)', 5.0, { min: 0, step: 1, group: G_H4 });

// Order Blocks de H1 (solo visual, no cambia las señales)
const G_OB = 'Order Blocks H1';
const showOb      = input('Mostrar OB de H1 (solo el más cercano de cada lado)', true, { group: G_OB });
const obTrendOnly = input('Solo el OB a favor de la tendencia mayor', true, { group: G_OB });

const G_VIS = 'Visual';
const showEmas    = input('Mostrar EMAs', true, { group: G_VIS });
const showLabels  = input('Mostrar etiquetas', true, { group: G_VIS });
const showLines   = input('Mostrar líneas (15 velas)', true, { group: G_VIS });
const tradeBoxes  = input('Operaciones como cajas (roja = SL, verde = TP)', true, { group: G_VIS });
const lineBars    = input('Largo de las líneas (velas)', 15, { min: 1, type: 'int', group: G_VIS });
const showPanel   = input('Mostrar panel', true, { group: G_VIS });
const statsN      = input('Operaciones en la estadística del panel', 50, { min: 10, max: 5000, type: 'int', group: G_VIS });
const panelPosIn  = input('Posición del panel', 'Arriba derecha', { options: ['Arriba derecha', 'Arriba izquierda', 'Abajo derecha', 'Abajo izquierda'], group: G_VIS });
const panelSizeIn = input('Tamaño del texto del panel', 'Pequeño', { options: ['Diminuto', 'Pequeño', 'Normal'], group: G_VIS });

// Avisos: crea UNA alerta de indicador con la condición «Cualquier llamada a alert()»
const G_ALR = 'Avisos (alerta: cualquier llamada a alert())';
const alertExits  = input('Avisar también de TP1, TP2, SL y Break Even', true, { group: G_ALR });
const preAlert    = input('Preaviso mientras se forma una señal (NO es para entrar)', true, { group: G_ALR });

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

// ───────────────────────── 2. CÁLCULOS BASE ─────────────────────────
const n = bar_count;
const NA = () => new Array(n).fill(null);
const emaFast  = ta.ema(close, emaFastLen);
const emaSlow  = ta.ema(close, emaSlowLen);
const emaMacro = ta.ema(close, emaMacroLen);
const rsiVal   = ta.rsi(close, rsiLen);
const dmi      = ta.dmi(adxLen, adxLen);
const diPlus = dmi.plus, diMinus = dmi.minus, adxVal = dmi.adx;
const atrVal   = ta.atr(atrLen);

// EMA 200 de H1 (vela de H1 ya cerrada → sin repintado)
const [h1Close, h1Ema] = useH1
  ? request.security('1h', (h) => [h.close, h.ta.ema(h.close, emaMacroLen)])
  : [NA(), NA()];

// Tendencia del marco mayor (vela ya cerrada → sin repintado). Misma regla que en el gráfico:
// alcista = cierre > EMA 200 y EMA 20 > EMA 50; bajista = al revés; si no, NEUTRAL (no se opera).
const HTF = { '15m': '15m', '30m': '30m', H1: '1h', H2: '2h', H3: '3h', H4: '4h', H6: '6h', H8: '8h', H12: '12h', D1: '1D', W1: '1W' };
const htfOff = htfMode === 'Desactivado';
const [htfC, htfE200, htfE20, htfE50] = htfOff
  ? [NA(), NA(), NA(), NA()]
  : request.security(HTF[htfMode] || '4h', (h) => [h.close, h.ta.ema(h.close, emaMacroLen), h.ta.ema(h.close, emaFastLen), h.ta.ema(h.close, emaSlowLen)]);
const gt = (a, b) => a !== null && b !== null && a > b;
const lt = (a, b) => a !== null && b !== null && a < b;
const htfUpAt   = (i) => gt(htfC[i], htfE200[i]) && gt(htfE20[i], htfE50[i]);
const htfDownAt = (i) => lt(htfC[i], htfE200[i]) && lt(htfE20[i], htfE50[i]);
const htfBuyOkAt  = (i) => (htfOff ? true : htfFlex ? !htfDownAt(i) : htfUpAt(i));
const htfSellOkAt = (i) => (htfOff ? true : htfFlex ? !htfUpAt(i) : htfDownAt(i));

// Sesión y franjas de noticias (hora UTC de apertura de la vela)
const inSess  = time.map((t) => inSession(t, '0800-1700', 'UTC'));
const inNews1 = time.map((t) => inSession(t, newsSess1, 'UTC'));
const inNews2 = time.map((t) => inSession(t, newsSess2, 'UTC'));

// ───────────────────────── 3. LÓGICA (series) ─────────────────────────
const trigBuyA  = ta.crossover(close, emaFast);
const trigSellA = ta.crossunder(close, emaFast);
const crossUpMacro = ta.crossover(close, emaMacro);
const crossDnMacro = ta.crossunder(close, emaMacro);

// ───────────────────────── 3b. LIQUIDEZ Y ZONAS FUERTES H4 ─────────────────────────
// Todo se calcula con velas H4 ya CERRADAS → no repinta.
// Liquidez  = máximos/mínimos de swing H4 (pivotes) que el precio aún no ha barrido.
// Zona fuerte = vela base anterior a una vela H4 de impulso (rango > X ATR y cuerpo > 60 %).
const needH4 = showLiq || showZones || avoidLevels || tp2ToLevel;
const [h4Ph, h4Pl, h4Dem, h4Sup, h4BaseH, h4BaseL, h4T] = needH4
  ? request.security('4h', (h) => {
      const ph = h.ta.pivothigh(h.high, liqLen, liqLen);
      const pl = h.ta.pivotlow(h.low, liqLen, liqLen);
      const a = h.ta.atr(14);
      const dem = [], sup = [];
      for (let k = 0; k < h.bar_count; k++) {
        const rng = h.high[k] - h.low[k];
        const body = Math.abs(h.close[k] - h.open[k]);
        const imp = a[k] !== null && rng > zoneImpulse * a[k] && body > 0.6 * rng;
        dem.push(imp && h.close[k] > h.open[k]);
        sup.push(imp && h.close[k] < h.open[k]);
      }
      return [shift(ph, 1), shift(pl, 1), shift(dem, 1), shift(sup, 1), shift(h.high, 2), shift(h.low, 2), shift(h.time, 1)];
    }, { offset: 0 })
  : [NA(), NA(), NA(), NA(), NA(), NA(), NA()];

// ───────────────────────── 3c. ORDER BLOCKS H1 (visual) ─────────────────────────
// OB de compra = última vela BAJISTA de H1 antes de una vela alcista que cierra por encima de su máximo.
// OB de venta  = última vela ALCISTA de H1 antes de una vela bajista que cierra por debajo de su mínimo.
const [obBull, obBear, obHi, obLo, obT, obH1T] = showOb
  ? request.security('1h', (h) => {
      const bull = [], bear = [];
      for (let k = 0; k < h.bar_count; k++) {
        bull.push(k > 0 && h.close[k - 1] < h.open[k - 1] && h.close[k] > h.open[k] && h.close[k] > h.high[k - 1]);
        bear.push(k > 0 && h.close[k - 1] > h.open[k - 1] && h.close[k] < h.open[k] && h.close[k] < h.low[k - 1]);
      }
      return [shift(bull, 1), shift(bear, 1), shift(h.high, 2), shift(h.low, 2), shift(h.time, 2), shift(h.time, 1)];
    }, { offset: 0 })
  : [NA(), NA(), NA(), NA(), NA(), NA()];

const lotFor = (slDist) => (slDist > 0 ? (capital * riskPct / 100) / (slDist * ozPerLot) : 0);
const f0 = (x) => fmt(x, '#'), f1 = (x) => fmt(x, '#.0'), f2 = (x) => fmt(x, '#.00');
const sgn = (x) => (x >= 0 ? '+' : '');

// Estado persistente (equivalente a las variables «var» de Pine)
const liqHi = [], liqHiLn = [], liqLo = [], liqLoLn = [];
const zTop = [], zBot = [], zDir = [], zBox = [];
const obTop = [], obBot = [], obDir = [], obTime = [];
let inTrade = false, tDir = 0, tBar = 0, tTime = 0, tEntry = null, tSL = null, tTP1 = null, tTP2 = null;
let tBE = false, tBeEarly = false, tTrail = null, tSlDist = null, tAdds = 0, tPend = false, tTp2Seen = false;
// registro guardado de la operación en curso (entrada real y TP/SL alcanzados) y sus eventos por vela
let tRec = null, tFx = null;
let lnE = null, lnS = null, lnT1 = null, lnT2 = null, bxS = null, bxT = null;
const tradePips = [], tradeWin = [], tradeTime = [];
const trailPlot = NA(), bgCol = NA(), buyArr = new Array(n).fill(false), sellArr = new Array(n).fill(false);
const addArr = new Array(n).fill(false), tp1Arr = new Array(n).fill(false), tp2Arr = new Array(n).fill(false);
let resAbove = null, supBelow = null, slDistNow = null;
let trendUpL = false, trendDownL = false, strongL = false;

const pipsOf = (exitP) => {
  const fullP = tDir * (exitP - tEntry) / pipSize;
  const tp1P = Math.abs(tTP1 - tEntry) / pipSize;
  const pr = partialPct / 100;
  return (tBE && pr > 0 ? pr * tp1P + (1 - pr) * fullP : fullP) - spreadPips;
};
const recordTrade = (exitP) => {
  tradePips.push(pipsOf(exitP));
  tradeWin.push(tBE ? 1 : tBeEarly ? 2 : 0);   // 1 = TP1, 2 = salió en BE antes del TP1, 0 = SL
  tradeTime.push(tTime);
  if (tradePips.length > statsN) { tradePips.shift(); tradeWin.shift(); tradeTime.shift(); }
};

// ── Señales congeladas ──
// Cada señal de vela cerrada se guarda (persist) con sus niveles. En las siguientes ejecuciones
// esas velas no se recalculan: se reutiliza lo guardado, así las señales, el SL y los TP no
// cambian al llegar velas nuevas, al recargar o al refrescar los datos de H1/H4.
// persist es null en el replay y en el probador (allí se calcula todo de nuevo).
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
let lbSig = null;

for (let i = 0; i < n; i++) {
  const c = close[i], o = open[i], hi = high[i], lo = low[i];
  const confirmed = barstate.isconfirmed(i);
  const atr = atrVal[i] ?? 0;

  const htfBuyOk = htfBuyOkAt(i), htfSellOk = htfSellOkAt(i);
  const newsBlock = useNews && (inNews1[i] || inNews2[i]);
  const sessionOk = (useSession ? inSess[i] : true) && !newsBlock;

  const trendUp   = gt(c, emaMacro[i]) && gt(emaFast[i], emaSlow[i]);
  const trendDown = lt(c, emaMacro[i]) && lt(emaFast[i], emaSlow[i]);
  const strongTrend = gt(adxVal[i], adxMin);
  const trigBuy = trigBuyA[i], trigSell = trigSellA[i];
  const rsiBuyOk  = rsiVal[i] !== null && rsiVal[i] >= rsiBuyMin && rsiVal[i] <= rsiBuyMax;
  const rsiSellOk = rsiVal[i] !== null && rsiVal[i] >= rsiSellMin && rsiVal[i] <= rsiSellMax;

  slDistNow = atr * slAtrMult;
  const h1BuyOk   = useH1 ? gt(h1Close[i], h1Ema[i]) : true;
  const h1SellOk  = useH1 ? lt(h1Close[i], h1Ema[i]) : true;
  const slopeBuy  = useSlope ? gt(emaSlow[i], emaSlow[i - slopeBars] ?? null) : true;
  const slopeSell = useSlope ? lt(emaSlow[i], emaSlow[i - slopeBars] ?? null) : true;
  const distOk    = useMaxDist ? emaFast[i] !== null && Math.abs(c - emaFast[i]) <= maxDistAtr * atr : true;
  const capOk     = useSlCap ? slDistNow / pipSize <= slCapPips : true;
  const diBuyOk   = useDi ? gt(diPlus[i], diMinus[i]) : true;
  const diSellOk  = useDi ? gt(diMinus[i], diPlus[i]) : true;
  const cRange    = hi - lo;
  const candleBuy  = useCandle ? c > o && c - lo >= 0.5 * cRange : true;
  const candleSell = useCandle ? c < o && hi - c >= 0.5 * cRange : true;
  const extraBuy  = h1BuyOk && slopeBuy && distOk && capOk && htfBuyOk && diBuyOk && candleBuy;
  const extraSell = h1SellOk && slopeSell && distOk && capOk && htfSellOk && diSellOk && candleSell;

  // ── 3b. Liquidez y zonas H4 ──
  const h4New = i > 0 && h4T[i] !== h4T[i - 1] && h4T[i] !== null;
  if (h4New) {
    if (h4Ph[i] !== null) {
      liqHi.push(h4Ph[i]);
      liqHiLn.push(showLiq ? line.new({ x1: i, y1: h4Ph[i], x2: i + 1, y2: h4Ph[i], extend: 'right', color: color.orange, style: 'dashed' }) : null);
      if (liqHi.length > 8) { liqHi.shift(); line.delete(liqHiLn.shift()); }
    }
    if (h4Pl[i] !== null) {
      liqLo.push(h4Pl[i]);
      liqLoLn.push(showLiq ? line.new({ x1: i, y1: h4Pl[i], x2: i + 1, y2: h4Pl[i], extend: 'right', color: color.aqua, style: 'dashed' }) : null);
      if (liqLo.length > 8) { liqLo.shift(); line.delete(liqLoLn.shift()); }
    }
    if (h4Dem[i] || h4Sup[i]) {
      zTop.push(h4BaseH[i]); zBot.push(h4BaseL[i]); zDir.push(h4Dem[i] ? 1 : -1);
      zBox.push(showZones ? box.new({ left: i, top: h4BaseH[i], right: i + 1, bottom: h4BaseL[i], borderColor: null, extend: 'right',
        bgColor: h4Dem[i] ? color.new(color.green, 85) : color.new(color.red, 85),
        text: h4Dem[i] ? 'Compra H4' : 'Venta H4', textColor: color.gray, textSize: 'tiny', textHAlign: 'right' }) : null);
      if (zTop.length > 10) { zTop.shift(); zBot.shift(); zDir.shift(); box.delete(zBox.shift()); }
    }
  }
  // Liquidez barrida → se borra
  for (let k = liqHi.length - 1; k >= 0; k--) if (hi > liqHi[k]) { liqHi.splice(k, 1); line.delete(liqHiLn.splice(k, 1)[0]); }
  for (let k = liqLo.length - 1; k >= 0; k--) if (lo < liqLo[k]) { liqLo.splice(k, 1); line.delete(liqLoLn.splice(k, 1)[0]); }
  // Zona rota (cierre al otro lado) → se borra
  for (let k = zTop.length - 1; k >= 0; k--) {
    const broken = zDir[k] === 1 ? c < zBot[k] : c > zTop[k];
    if (broken) { zTop.splice(k, 1); zBot.splice(k, 1); zDir.splice(k, 1); box.delete(zBox.splice(k, 1)[0]); }
  }
  // Nivel H4 más cercano por encima (resistencia) y por debajo (soporte)
  resAbove = null; supBelow = null;
  for (const v of liqHi) if (v > c) resAbove = resAbove === null ? v : Math.min(resAbove, v);
  for (const v of liqLo) if (v < c) supBelow = supBelow === null ? v : Math.max(supBelow, v);
  for (let k = 0; k < zDir.length; k++) {
    if (zDir[k] === -1 && zBot[k] > c) resAbove = resAbove === null ? zBot[k] : Math.min(resAbove, zBot[k]);
    if (zDir[k] === 1 && zTop[k] < c) supBelow = supBelow === null ? zTop[k] : Math.max(supBelow, zTop[k]);
  }
  const tp1DistNow = slDistNow + tp1Extra * pipSize;
  const levelBuyOk  = avoidLevels ? (resAbove === null || resAbove >= c + tp1DistNow) : true;
  const levelSellOk = avoidLevels ? (supBelow === null || supBelow <= c - tp1DistNow) : true;

  // Ruptura: el precio cierra cruzando la EMA 200 con las EMAs alineadas y el ADX subiendo
  const adxRising = i > 0 && gt(adxVal[i], adxVal[i - 1]);
  const brkBuy  = useBreak && crossUpMacro[i] && gt(emaFast[i], emaSlow[i]) && adxRising && rsiVal[i] !== null && rsiVal[i] >= rsiBuyMin;
  const brkSell = useBreak && crossDnMacro[i] && lt(emaFast[i], emaSlow[i]) && adxRising && rsiVal[i] !== null && rsiVal[i] <= rsiSellMax;

  const buyCore  = trendUp && strongTrend && ((trigBuy && rsiBuyOk) || brkBuy) && sessionOk && extraBuy && levelBuyOk;
  const sellCore = trendDown && strongTrend && ((trigSell && rsiSellOk) || brkSell) && sessionOk && extraSell && levelSellOk;
  const buySetup  = buyCore && confirmed;
  const sellSetup = sellCore && confirmed;

  // ── 3c. Order Blocks H1 ──
  const obNew = i > 0 && obH1T[i] !== null && obH1T[i] !== obH1T[i - 1];
  if (obNew && (obBull[i] || obBear[i])) {
    obTop.push(obHi[i]); obBot.push(obLo[i]); obDir.push(obBull[i] ? 1 : -1); obTime.push(obT[i]);
    if (obTop.length > 30) { obTop.shift(); obBot.shift(); obDir.shift(); obTime.shift(); }
  }
  for (let k = obTop.length - 1; k >= 0; k--) {
    const obBroken = obDir[k] === 1 ? c < obBot[k] : c > obTop[k];
    if (obBroken) { obTop.splice(k, 1); obBot.splice(k, 1); obDir.splice(k, 1); obTime.splice(k, 1); }
  }

  // ── 4. Seguimiento de la operación activa ──
  let beEarlyHit = false, tp1Hit = false, beLvl = null, beDir = 0, exitPx = null, exitKind = 0, tp2Hit = false;
  let aNow = '', aOut = '';

  if (inTrade && i > tBar) {
    if (tPend) {
      tEntry = tRec && tRec.f !== undefined ? tRec.f : o; tPend = false;
      if (tRec && tRec.f === undefined && confirmed && !isFrozen(time[i])) tRec.f = tEntry;
    }
    const stopLvl = tBE ? (useTrail ? tTrail : tEntry) : tBeEarly ? tEntry : tSL;
    // Velas ya vistas: se repite lo que pasó (aunque al recargar el proveedor mande precios algo distintos)
    const fxm = tFx && isFrozen(time[i]) ? tFx : null;
    if (fxm) {
      const e = fxm.get(time[i]);
      if (e) {
        if (e[0] & 1) { tBE = true; tp1Hit = true; beLvl = tTP1; beDir = tDir; tTrail = tEntry; }
        if (e[0] & 2) { tBeEarly = true; beEarlyHit = true; }
        if (e[0] & 4) { tp2Hit = true; if (useTrail) tTp2Seen = true; }
        if (e[0] & 8) { inTrade = false; exitPx = e[1]; exitKind = e[2]; }
      }
    } else if (tDir === 1) {
      if (lo <= stopLvl) {
        inTrade = false;
        exitPx = Math.min(o, stopLvl);   // si la vela abre ya por debajo del stop (hueco), sale a la apertura
        exitKind = tBE || tBeEarly ? 2 : 1;
      } else {
        if (!tBE && hi >= tTP1) {
          tBE = true; tp1Hit = true; beLvl = tTP1; beDir = tDir; tTrail = tEntry;
          // Peor escenario: si en esta MISMA vela el precio volvió a la entrada → el resto sale en BE
          if (lo <= tEntry) { inTrade = false; exitPx = tEntry; exitKind = 2; }
        }
        // Break Even anticipado: al ir ganando X pips sin haber tocado TP1
        if (inTrade && beEarly && !tBE && !tBeEarly && hi >= tEntry + beEarlyPips * pipSize) {
          tBeEarly = true; beEarlyHit = true;
          if (lo <= tEntry) { inTrade = false; exitPx = tEntry; exitKind = 2; }
        }
        if (inTrade && hi >= tTP2 && !tTp2Seen) {
          tp2Hit = true;
          if (useTrail) tTp2Seen = true;
          else { inTrade = false; exitPx = tTP2; exitKind = 3; }
        }
      }
    } else {
      if (hi >= stopLvl) {
        inTrade = false;
        exitPx = Math.max(o, stopLvl);
        exitKind = tBE || tBeEarly ? 2 : 1;
      } else {
        if (!tBE && lo <= tTP1) {
          tBE = true; tp1Hit = true; beLvl = tTP1; beDir = tDir; tTrail = tEntry;
          if (hi >= tEntry) { inTrade = false; exitPx = tEntry; exitKind = 2; }
        }
        if (inTrade && beEarly && !tBE && !tBeEarly && lo <= tEntry - beEarlyPips * pipSize) {
          tBeEarly = true; beEarlyHit = true;
          if (hi >= tEntry) { inTrade = false; exitPx = tEntry; exitKind = 2; }
        }
        if (inTrade && lo <= tTP2 && !tTp2Seen) {
          tp2Hit = true;
          if (useTrail) tTp2Seen = true;
          else { inTrade = false; exitPx = tTP2; exitKind = 3; }
        }
      }
    }
    const bits = (tp1Hit ? 1 : 0) | (beEarlyHit ? 2 : 0) | (tp2Hit ? 4 : 0) | (!inTrade ? 8 : 0);
    if (!fxm && tRec && Array.isArray(tRec.x) && confirmed && bits) {
      tRec.x = tRec.x.filter((e) => e[0] !== time[i]);
      tRec.x.push([time[i], bits, exitPx, exitKind]);
    }
  }

  if (exitPx !== null) recordTrade(exitPx);
  // Probador de estrategias: cierre parcial en TP1 y salida del resto
  if (tp1Hit && partialPct > 0) strategy.close(i, { price: tTP1, fraction: partialPct / 100, comment: 'TP1' });
  if (exitPx !== null) strategy.close(i, { price: exitPx, comment: exitKind === 3 ? 'TP2' : exitKind === 2 ? (tBE && useTrail ? 'Trailing' : 'Break Even') : 'SL' });

  // Avisos de gestión de la operación (TP1, TP2, salida)
  const nl = () => (aNow !== '' ? '\n' : '');
  if (alertExits && tp1Hit)
    aNow += 'XAUUSD: TP1 ✔ ' + f2(beLvl) + (partialPct > 0 ? ' · cierra ' + f0(partialPct) + ' % y SL a Break Even' : ' · SL a Break Even');
  if (alertExits && beEarlyHit)
    aNow += nl() + 'XAUUSD: +' + f0(beEarlyPips) + ' pips ✔ mueve el SL a Break Even (' + f2(tEntry) + ')';
  if (alertExits && tp2Hit && exitPx === null)
    aNow += nl() + 'XAUUSD: TP2 ✔ ' + f2(tTP2) + ' · el resto sigue con trailing';
  if (alertExits && exitPx !== null) {
    const xTxt = exitKind === 3 ? 'TP2 ✔ cierra el resto' : exitKind === 2 ? (!tBE ? 'Break Even: sale a 0 (antes del TP1)' : useTrail ? 'Salida por trailing' : 'Break Even: cierra el resto') : 'SL ✖';
    aNow += nl() + 'XAUUSD: ' + xTxt + ' · ' + f2(exitPx) + ' · Total operación: ' + sgn(pipsOf(exitPx)) + f0(pipsOf(exitPx)) + ' pips';
  }

  // Las líneas y cajas quedan quietas donde salió la señal; solo se alargan si la operación
  // sigue abierta (o se cierra) más allá de su largo
  if (lnE && (inTrade || exitPx !== null) && i > lnE.x2) {
    lnE.x2 = i;
    if (lnS) lnS.x2 = i;
    if (lnT1) lnT1.x2 = i;
    if (lnT2) lnT2.x2 = i;
  }
  if (bxS && (inTrade || exitPx !== null) && i > bxS.right) {
    bxS.right = i;
    if (bxT) bxT.right = i;
  }

  // Marcas de salida: TP2, Break Even / trailing y SL
  if (showLabels && (tp2Hit || exitPx !== null)) {
    const mPx = tp2Hit ? tTP2 : exitPx;
    const mPip = tDir * (mPx - tEntry) / pipSize;
    let mTxt = tp2Hit && useTrail ? 'TP2 ✔ +' + f0(mPip) + ' pips (el resto sigue con trailing)'
      : exitKind === 3 ? 'TP2 ✔ +' + f0(mPip) + ' pips (cierra el resto)'
      : exitKind === 2 ? (!tBE ? 'BE: sale a 0 pips (antes del TP1)' : useTrail ? 'Salida trailing ' + sgn(mPip) + f0(mPip) + ' pips' : 'BE: cierra el resto (0 pips)')
      : 'SL ✖ ' + f0(mPip) + ' pips';
    if (exitPx !== null) { const tot = pipsOf(exitPx); mTxt += '\nTotal operación: ' + sgn(tot) + f0(tot) + ' pips'; }
    const mCol = tp2Hit || exitKind === 3 ? '#1B5E20' : exitKind === 1 ? color.red : color.gray;
    label.new({ x: i, y: mPx, text: mTxt, style: tDir === 1 ? (exitKind === 1 ? 'up' : 'down') : (exitKind === 1 ? 'down' : 'up'), color: mCol, textColor: color.white, size: 'small' });
  }

  // Trailing: al cierre de cada vela el stop sube (o baja) hasta la EMA 20 o sigue al precio a X ATR; nunca retrocede
  if (inTrade && tBE && useTrail) {
    const trailRef = trailMode === 'ATR' ? (tDir === 1 ? hi - atr * trailAtrMult : lo + atr * trailAtrMult) : emaFast[i];
    if (trailRef !== null) tTrail = tDir === 1 ? Math.max(tTrail, trailRef) : Math.min(tTrail, trailRef);
  }

  // Piramidación: con la operación ya protegida (TP1 tocado), un nuevo pullback a favor avisa para AÑADIR
  const addBuy  = usePyr && inTrade && tBE && tDir === 1 && tAdds < maxAdds && buySetup;
  const addSell = usePyr && inTrade && tBE && tDir === -1 && tAdds < maxAdds && sellSetup;

  // REGLA: una sola operación a la vez. Mientras haya una abierta, cualquier señal nueva se ignora.
  const canTrade = !inTrade;
  let buySignal  = buySetup && canTrade && !addBuy;
  let sellSignal = sellSetup && canTrade && !addSell;
  if (buySignal && !xfOk(i, 1)) buySignal = false;
  if (sellSignal && !xfOk(i, -1)) sellSignal = false;
  // Velas ya vistas y cerradas: manda lo guardado
  const fz = isFrozen(time[i]) ? frozenSig.get(time[i]) : undefined;
  if (isFrozen(time[i])) { buySignal = !!fz && fz.d === 1; sellSignal = !!fz && fz.d === -1; }
  if (fz && inTrade) {
    // la operación recalculada no existía cuando se dio la señal guardada: se descarta
    for (const h of [lnE, lnS, lnT1, lnT2, bxS, bxT, lbSig]) if (h) h.delete();
    lnE = lnS = lnT1 = lnT2 = bxS = bxT = lbSig = null;
    inTrade = false;
  }

  if (addBuy || addSell) {
    tAdds += 1;
    const addStop = useTrail ? tTrail : tEntry;
    if (showLabels)
      label.new({ x: i, y: addBuy ? lo - atr * 0.5 : hi + atr * 0.5,
        text: (addBuy ? 'AÑADIR COMPRA #' : 'AÑADIR VENTA #') + tAdds + '\nEntrada: ' + f2(c) + '\nSL común: ' + f2(addStop) + '  (' + f1(Math.abs(c - addStop) / pipSize) + ' pips)',
        style: addBuy ? 'up' : 'down', color: color.navy, textColor: color.white, size: 'small', align: 'left' });
  }

  // ── 6. Nueva señal: niveles, etiquetas y líneas ──
  if (buySignal || sellSignal) {
    const dir = buySignal ? 1 : -1;
    let entry = c;
    let slDist = slDistNow;
    let tp1Dist = slDist + tp1Extra * pipSize;
    let strongNow = useStrongTp2 && adxVal[i] !== null && adxVal[i] >= adxStrong;
    let tp2Dist = slDist * (strongNow ? tp2StrongMult : tp2Mult);
    let slLvl = entry - dir * slDist;
    let tp1Lvl = entry + dir * tp1Dist;
    let tp2Lvl = entry + dir * tp2Dist;
    let tp2AtH4 = false;
    // TP2 en la próxima zona/liquidez H4 si está entre TP1 y el TP2 normal
    if (tp2ToLevel) {
      const obst = dir === 1 ? resAbove : supBelow;
      if (obst !== null) {
        const cand = obst - dir * levelBuf * pipSize;
        if (dir * (cand - tp1Lvl) > 0 && dir * (tp2Lvl - cand) > 0) { tp2Lvl = cand; tp2Dist = Math.abs(cand - entry); tp2AtH4 = true; }
      }
    }
    if (fz) {
      ({ e: entry, sd: slDist, d1: tp1Dist, d2: tp2Dist, sl: slLvl, tp1: tp1Lvl, tp2: tp2Lvl, st: strongNow, h4: tp2AtH4 } = fz);
      tRec = fz; tFx = Array.isArray(fz.x) ? new Map(fz.x.map((e) => [e[0], [e[1], e[2], e[3]]])) : null;
    } else if (mem && confirmed) {
      tRec = { t: time[i], c, d: dir, e: entry, sd: slDist, d1: tp1Dist, d2: tp2Dist, sl: slLvl, tp1: tp1Lvl, tp2: tp2Lvl, st: strongNow, h4: tp2AtH4, x: [] };
      tFx = null;
      mem.sig.push(tRec);
    } else { tRec = null; tFx = null; }
    inTrade = true; tDir = dir; tBar = i; tTime = time[i]; tEntry = entry; tSL = slLvl; tTP1 = tp1Lvl; tTP2 = tp2Lvl;
    tBE = false; tBeEarly = false; tTrail = null; tSlDist = slDist; tAdds = 0; tTp2Seen = false; tPend = entryNext;
    strategy.entry(i, dir === 1 ? 'long' : 'short', { sl: slLvl, tp: tp2Lvl, nextOpen: entryNext, comment: dir === 1 ? 'Compra' : 'Venta' });

    // Aviso de nueva operación con todos los niveles
    aOut += (aOut !== '' ? '\n\n' : '') + (dir === 1 ? '🟢 COMPRA' : '🔴 VENTA') + ' XAUUSD' +
      '\nEntrada: ' + f2(entry) +
      '\nSL: ' + f2(slLvl) + ' (-' + f0(slDist / pipSize) + ' pips)' +
      '\nTP1: ' + f2(tp1Lvl) + ' (+' + f0(tp1Dist / pipSize) + ' pips)' +
      '\nTP2: ' + f2(tp2Lvl) + ' (+' + f0(tp2Dist / pipSize) + ' pips)' +
      (showLot ? '\nLote: ' + f2(lotFor(slDist)) : '');

    if (showLabels) {
      const txt = (dir === 1 ? 'COMPRA' : 'VENTA') +
        '\nEntrada: ' + f2(entry) +
        '\nSL: ' + f2(slLvl) + '  (-' + f1(slDist / pipSize) + ' pips)' +
        '\nTP1: ' + f2(tp1Lvl) + '  (+' + f1(tp1Dist / pipSize) + ' pips)' +
        '\nTP2: ' + f2(tp2Lvl) + '  (+' + f1(tp2Dist / pipSize) + ' pips)' +
        (strongNow ? '  [tendencia fuerte]' : '') + (tp2AtH4 ? '  [nivel H4]' : '') +
        (showLot ? '\nLote: ' + f2(lotFor(slDist)) : '');
      lbSig = label.new({ x: i, y: dir === 1 ? lo - atr * 0.5 : hi + atr * 0.5, text: txt, style: dir === 1 ? 'up' : 'down',
        color: dir === 1 ? color.teal : color.maroon, textColor: color.white, size: 'small', align: 'left' });
    }

    if (showLines) {
      const x2 = i + lineBars;
      lnE  = line.new({ x1: i, y1: entry, x2, y2: entry, color: color.gray, width: 2 });
      // Con cajas, el SL y el TP2 son los bordes de las cajas; el TP1 queda como línea discontinua
      lnS  = tradeBoxes ? null : line.new({ x1: i, y1: slLvl, x2, y2: slLvl, color: color.red, width: 2 });
      lnT1 = line.new({ x1: i, y1: tp1Lvl, x2, y2: tp1Lvl, color: '#66BB6A', width: 2, style: tradeBoxes ? 'dashed' : 'solid' });
      lnT2 = tradeBoxes ? null : line.new({ x1: i, y1: tp2Lvl, x2, y2: tp2Lvl, color: '#1B5E20', width: 2 });
    } else {
      lnE = lnS = lnT1 = lnT2 = null;
    }

    // Cajas de la operación: roja de la entrada al SL, verde de la entrada al TP2
    if (tradeBoxes) {
      const bx2 = i + lineBars;
      bxS = box.new({ left: i, top: Math.max(entry, slLvl), right: bx2, bottom: Math.min(entry, slLvl),
        borderColor: color.new(color.red, 30), borderWidth: 1, bgColor: color.new(color.red, 80),
        text: 'SL  -' + f0(slDist / pipSize) + ' pips', textColor: color.red, textSize: 'small', textHAlign: 'right', textVAlign: dir === 1 ? 'bottom' : 'top' });
      bxT = box.new({ left: i, top: Math.max(entry, tp2Lvl), right: bx2, bottom: Math.min(entry, tp2Lvl),
        borderColor: color.new(color.green, 30), borderWidth: 1, bgColor: color.new(color.green, 80),
        text: 'TP2  +' + f0(tp2Dist / pipSize) + ' pips', textColor: color.green, textSize: 'small', textHAlign: 'right', textVAlign: dir === 1 ? 'top' : 'bottom' });
    } else {
      bxS = bxT = null;
    }
  }

  // Marca del Break Even anticipado (+X pips)
  if (beEarlyHit && showLabels)
    label.new({ x: i, y: tEntry + tDir * beEarlyPips * pipSize, text: '+' + f0(beEarlyPips) + ' pips ✔ SL a Break Even',
      style: tDir === 1 ? 'down' : 'up', color: color.gray, textColor: color.white, size: 'small' });
  // Marca de Break Even cuando se toca TP1
  if (tp1Hit && showLabels)
    label.new({ x: i, y: beLvl, text: partialPct > 0 ? 'TP1 ✔ Cierra ' + f0(partialPct) + ' % y mueve SL a Break Even' : 'TP1 ✔ Mover SL a Break Even',
      style: beDir === 1 ? 'down' : 'up', color: '#66BB6A', textColor: color.black, size: 'small' });

  // Series para dibujar y avisar
  if (buySignal) buyArr[i] = true;
  if (sellSignal) sellArr[i] = true;
  if (addBuy || addSell) addArr[i] = true;
  if (tp1Hit) tp1Arr[i] = true;
  if (tp2Hit) tp2Arr[i] = true;
  if (inTrade && tBE && useTrail) trailPlot[i] = tTrail;
  if (useSession && inSess[i]) bgCol[i] = color.new(color.yellow, 94);

  // Preaviso: la señal se está formando en la vela abierta (puede desaparecer antes del cierre)
  const preBuy  = preAlert && !confirmed && !inTrade && buyCore;
  const preSell = preAlert && !confirmed && !inTrade && sellCore;
  if (preBuy || preSell)
    aNow += nl() + '⚠️ Posible ' + (preBuy ? 'COMPRA' : 'VENTA') + ' formándose en XAUUSD (' + f2(c) + '). NO entres: espera la confirmación al cierre de la vela.';

  // Avisos inmediatos (TP1, TP2, SL, Break Even y preaviso): no esperan al cierre de la vela
  if (aNow !== '') alert(aNow, { index: i, freq: 'bar' });
  // Aviso de nueva operación: solo con la vela cerrada (señal confirmada)
  if (aOut !== '') alert(aOut, { index: i, freq: 'close' });

  if (i === n - 1) { trendUpL = trendUp; trendDownL = trendDown; strongL = strongTrend; }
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

// OB de H1: solo el más cercano de cada lado, dibujado en la última vela
if (showOb && n > 0) {
  const L = n - 1;
  let iBull = -1, iBear = -1;
  for (let k = 0; k < obDir.length; k++) {
    if (obDir[k] === 1 && (iBull < 0 || obTop[k] > obTop[iBull])) iBull = k;
    if (obDir[k] === -1 && (iBear < 0 || obBot[k] < obBot[iBear])) iBear = k;
  }
  if (iBull >= 0 && (!obTrendOnly || htfBuyOkAt(L)))
    box.new({ left: obTime[iBull], top: obTop[iBull], right: time[L], bottom: obBot[iBull], xloc: 'time', extend: 'right',
      borderColor: color.new(color.green, 40), borderWidth: 1, bgColor: color.new(color.green, 90),
      text: 'OB H1 compra', textColor: color.new(color.green, 20), textSize: 'tiny', textHAlign: 'right' });
  if (iBear >= 0 && (!obTrendOnly || htfSellOkAt(L)))
    box.new({ left: obTime[iBear], top: obTop[iBear], right: time[L], bottom: obBot[iBear], xloc: 'time', extend: 'right',
      borderColor: color.new(color.red, 40), borderWidth: 1, bgColor: color.new(color.red, 90),
      text: 'OB H1 venta', textColor: color.new(color.red, 20), textSize: 'tiny', textHAlign: 'right' });
}

// ───────────────────────── 7. DIBUJO DE EMAs Y MARCAS ─────────────────────────
if (showEmas) {
  plot(emaFast, { title: 'EMA Rápida', color: color.orange, lineWidth: 1 });
  plot(emaSlow, { title: 'EMA Lenta', color: color.blue, lineWidth: 1 });
  plot(emaMacro, { title: 'EMA Macro', color: color.purple, lineWidth: 2 });
}
for (let i = 0; i < n; i++) {
  if (buyArr[i]) marker(i, { position: 'below', shape: 'arrowUp', color: color.teal, text: '' });
  if (sellArr[i]) marker(i, { position: 'above', shape: 'arrowDown', color: color.maroon, text: '' });
}
if (useTrail) plot(trailPlot, { title: 'Trailing stop', color: color.red, lineWidth: 1 });
if (useSession) bgcolor(bgCol);

// ───────────────────────── 8. PANEL INFORMATIVO ─────────────────────────
if (showPanel && n > 0) {
  const L = n - 1;
  const pos = panelPosIn === 'Arriba izquierda' ? 'top_left' : panelPosIn === 'Abajo derecha' ? 'bottom_right' : panelPosIn === 'Abajo izquierda' ? 'bottom_left' : 'top_right';
  const sz = panelSizeIn === 'Diminuto' ? 'tiny' : panelSizeIn === 'Normal' ? 'normal' : 'small';
  const panel = table.new(pos, { bgColor: color.new(color.black, 15), frameColor: color.gray });
  const cell = (col, row, txt, col2) => panel.cell(col, row, txt, { color: col2 || color.white, size: sz });
  const adxL = adxVal[L] ?? 0;
  // Si el ADX no llega al mínimo, la tendencia se marca como DÉBIL (el indicador no opera en ese caso)
  const trendBase = trendUpL ? 'ALCISTA' : trendDownL ? 'BAJISTA' : 'NEUTRAL';
  const trendTxt = (trendUpL || trendDownL) && !strongL ? trendBase + ' DÉBIL' : trendBase;
  const trendCol = !strongL ? color.gray : trendUpL ? color.lime : trendDownL ? color.red : color.gray;
  const nRes = tradeWin.length;
  let wins = 0, bes = 0;
  for (const r of tradeWin) { if (r === 1) wins++; else if (r === 2) bes++; }
  const losses = nRes - wins - bes;
  const wrTxt = nRes > 0 ? fmt(100 * wins / nRes, '#.0') + ' %' : 'Sin datos';
  const inSessL = inSess[L];

  cell(0, 0, 'XAUUSD EMA·RSI·ADX');
  cell(1, 0, inTrade ? (tDir === 1 ? 'Compra activa' : 'Venta activa') : 'Sin operación');
  cell(0, 1, 'Tendencia');
  cell(1, 1, trendTxt + '  (ADX ' + f1(adxL) + (strongL ? '' : ' < ' + fmt(adxMin, '#.#')) + ')', trendCol);
  cell(0, 2, 'ATR');
  cell(1, 2, f1((atrVal[L] ?? 0) / pipSize) + ' pips');
  cell(0, 3, useSession ? 'Sesión 08-17 UTC (filtro ON)' : 'Sesión 08-17 UTC (info)');
  cell(1, 3, inSessL ? 'ABIERTA' : 'CERRADA', inSessL ? color.lime : color.orange);
  cell(0, 4, 'Últ. ' + nRes + ' ops' + (nRes > 0 ? ' (desde ' + formatTime(tradeTime[0], 'dd/MM', 'UTC') + ')' : ''));
  cell(1, 4, wins + ' ganadoras (TP1) / ' + (bes > 0 ? bes + ' BE / ' : '') + losses + ' perdedoras (SL)');
  if (showLot) {
    const lotDist = inTrade ? tSlDist : slDistNow;
    cell(0, 5, 'Lote (' + fmt(riskPct, '#.##') + ' % riesgo)');
    cell(1, 5, f2(lotFor(lotDist)) + ' lotes  (SL ' + f1(lotDist / pipSize) + ' pips)', color.aqua);
  }
  if (showLiq || showZones) {
    const cL = close[L];
    const resTxt = resAbove === null ? '—' : f2(resAbove) + ' (+' + f0((resAbove - cL) / pipSize) + ')';
    const supTxt = supBelow === null ? '—' : f2(supBelow) + ' (-' + f0((cL - supBelow) / pipSize) + ')';
    cell(0, 6, 'H4 resist. / soporte (pips)');
    cell(1, 6, resTxt + '  /  ' + supTxt, color.orange);
  }
  const hu = htfUpAt(L), hd = htfDownAt(L);
  const htfTxt = htfOff ? 'Filtro desactivado' : hu ? 'ALCISTA → solo compras' : hd ? 'BAJISTA → solo ventas' : (htfFlex ? 'NEUTRAL → compras y ventas' : 'NEUTRAL → no opera');
  cell(0, 7, 'Tendencia ' + htfMode);
  cell(1, 7, htfTxt, htfOff ? color.gray : hu ? color.lime : hd ? color.red : color.gray);
  let pWon = 0, pLost = 0;
  for (const tp of tradePips) { if (tp > 0) pWon += tp; else pLost += tp; }
  const nTr = tradePips.length;
  cell(0, 8, 'Winrate (simulado)');
  cell(1, 8, wrTxt, color.yellow);
  cell(0, 9, 'Pips netos (−' + fmt(spreadPips, '#.#') + ' spread/op)');
  cell(1, 9, nTr > 0 ? sgn(pWon + pLost) + f0(pWon + pLost) + '  (+' + f0(pWon) + ' / ' + f0(pLost) + ')' : '—', pWon + pLost >= 0 ? color.lime : color.red);
  const pf = pLost < 0 ? pWon / Math.abs(pLost) : null;
  cell(0, 10, 'Profit factor · media/op');
  cell(1, 10, nTr > 0 ? (pf === null ? '∞' : f2(pf)) + '  ·  ' + sgn(pWon + pLost) + f1((pWon + pLost) / nTr) + ' pips' : '—', pf === null || pf >= 1 ? color.lime : color.red);
}

// ───────────────────────── 9. ALERTAS ─────────────────────────
alertcondition('Compra XAUUSD', buyArr, 'XAUUSD: señal de COMPRA (EMA20 + RSI + ADX)');
alertcondition('Venta XAUUSD', sellArr, 'XAUUSD: señal de VENTA (EMA20 + RSI + ADX)');
alertcondition('Añadir posición (piramidar)', addArr, 'XAUUSD: nuevo pullback a favor, posible AÑADIDO a la operación protegida');
alertcondition('TP2 tocado', tp2Arr, 'XAUUSD: TP2 alcanzado');
alertcondition('TP1 tocado (Break Even)', tp1Arr, 'XAUUSD: TP1 alcanzado, mover SL a Break Even');
`;
