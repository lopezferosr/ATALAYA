/**
 * Variantes de ajustes que el apartado «Resultados → Mejorar» compara con los ajustes actuales.
 * Son solo cambios de inputs que ya existen en cada indicador: el indicador original no cambia
 * y cualquier variante se puede deshacer desde los ajustes del indicador.
 */
export type Params = Record<string, number | string | boolean>;
export interface Variant { id: string; name: string; desc: string; params: Params }

const USTS: Variant[] = [
  { id: 'mode-eq', name: 'Modo EQUILIBRADO', desc: 'Pide más confirmaciones que el modo AGRESIVO', params: { 'Modo de trading': 'EQUILIBRADO' } },
  { id: 'mode-co', name: 'Modo CONSERVADOR', desc: 'Solo con H1 y H4 a favor y todas las confirmaciones', params: { 'Modo de trading': 'CONSERVADOR' } },
  { id: 'q-med', name: 'Filtro de calidad Medio', desc: 'H1 o H4 a favor y ninguno en contra (en vez de los dos a favor)', params: { 'Filtro de calidad (modo AGRESIVO)': 'Medio' } },
  { id: 'score90', name: 'Puntuación mínima 90', desc: 'Solo las señales con más confluencias', params: { 'Puntuación mínima personalizada': true, 'Mínimo': 90 } },
  { id: 'score75', name: 'Puntuación mínima 75', desc: 'Más señales, con menos confluencias', params: { 'Puntuación mínima personalizada': true, 'Mínimo': 75 } },
  { id: 'score95', name: 'Puntuación mínima 95', desc: 'Solo las señales casi perfectas', params: { 'Puntuación mínima personalizada': true, 'Mínimo': 95 } },
  { id: 'score80', name: 'Puntuación mínima 80', desc: 'Algo más de señales que el mínimo por defecto', params: { 'Puntuación mínima personalizada': true, 'Mínimo': 80 } },
  { id: 'be', name: 'Breakeven tras TP1', desc: 'El SL pasa a la entrada al tocar TP1', params: { 'Mover el SL a breakeven tras TP1 (si no, el SL queda fijo)': true } },
  { id: 'tp-short', name: 'Objetivos cortos', desc: 'TP1 0,75R · TP2 1,5R · TP3 2,25R', params: { 'TP1 (R)': 0.75, 'TP2 (R)': 1.5, 'TP3 (R)': 2.25 } },
  { id: 'tp-long', name: 'Objetivos largos', desc: 'TP1 1,5R · TP2 3R · TP3 4,5R', params: { 'TP1 (R)': 1.5, 'TP2 (R)': 3, 'TP3 (R)': 4.5 } },
  { id: 'tp-run', name: 'Dejar correr el último tercio', desc: 'TP1 1R · TP2 2R · TP3 5R', params: { 'TP1 (R)': 1, 'TP2 (R)': 2, 'TP3 (R)': 5 } },
  { id: 'tp-quick', name: 'Asegurar pronto', desc: 'TP1 0,5R · TP2 1R · TP3 2R', params: { 'TP1 (R)': 0.5, 'TP2 (R)': 1, 'TP3 (R)': 2 } },
  { id: 'sl-max2', name: 'SL máximo 2×ATR', desc: 'Descarta señales con el SL muy lejos (por defecto 3×ATR)', params: { 'SL máximo (×ATR)': 2 } },
  { id: 'sl-min1', name: 'SL mínimo 1×ATR', desc: 'Evita SL demasiado ajustados (por defecto 0,5×ATR)', params: { 'SL mínimo (×ATR)': 1 } },
  { id: 'sl-wide', name: 'SL con más margen', desc: 'Margen de seguridad del SL 0,5×ATR (en vez de 0,25)', params: { 'Margen de seguridad del SL (×ATR)': 0.5 } },
  { id: 'macro', name: 'Evitar datos macro', desc: 'Sin señales nuevas a la hora de los datos de EE. UU.', params: { 'Evitar horas de datos macro de EE. UU. (todos los días)': true } },
  { id: 'novol', name: 'Sin filtro de volatilidad', desc: 'También con ATR fuera de lo normal', params: { 'Filtro de volatilidad': false } },
  { id: 'nocandle', name: 'Sin confirmación de vela', desc: 'No exige vela a favor en la señal', params: { 'Confirmación de vela': false } },
  { id: 'noadapt', name: 'Sin ponderación adaptativa', desc: 'Todas las estrategias internas pesan igual', params: { 'Ponderación adaptativa de estrategias': false } },
  { id: 'asia', name: 'Permitir Asia', desc: 'También señales en la sesión asiática', params: { 'Permitir señales en Asia': true } },
  { id: 'nosess', name: 'Sin filtro de sesiones', desc: 'Señales a cualquier hora', params: { 'Filtro de sesiones': false } },
];

const EMA: Variant[] = [
  { id: 'h1', name: '1) EMA 200 de H1 a favor', desc: 'Solo compras sobre la EMA 200 de H1 y ventas por debajo', params: { '1) EMA 200 de H1 a favor': true } },
  { id: 'slope', name: '2) Pendiente de la EMA 50', desc: 'La EMA 50 tiene que ir en la dirección de la operación', params: { '2) Pendiente de la EMA 50 a favor': true } },
  { id: 'dist', name: '3) Cerca de la EMA 20', desc: 'No entra si el precio se ha alejado más de 1 ATR', params: { '3) Distancia máx. a la EMA 20 (x ATR)': true } },
  { id: 'cap', name: '4) Tope del SL 70 pips', desc: 'Descarta operaciones con el SL demasiado lejos', params: { '4) Tope del SL (pips): no opera si lo supera': true } },
  { id: 'trail', name: '6) Trailing tras TP1', desc: 'Tras TP1 sigue el precio con la EMA 20 en vez de cerrar en TP2', params: { '6) Trailing stop tras TP1 (TP2 ya no cierra)': true } },
  { id: 'di', name: '7) DI a favor', desc: 'DI+ por encima de DI− en compras y al revés en ventas', params: { '7) Dirección del ADX a favor (DI+ > DI− en compras, al revés en ventas)': true } },
  { id: 'candle', name: '8) Vela de señal fuerte', desc: 'La vela de la señal cierra a favor y en la mitad buena', params: { '8) Vela de señal fuerte (a favor y cierre en la mitad buena de su rango)': true } },
  { id: 'be', name: 'Break Even a 60 pips', desc: 'El SL pasa a la entrada al ir ganando 60 pips', params: { 'Mover SL a Break Even al ir ganando (pips)': true } },
  { id: 'strong', name: 'C) TP2 lejano con ADX ≥ 30', desc: 'TP2 a 3,5× el SL si la tendencia es fuerte', params: { 'C) TP2 más lejano si la tendencia es fuerte: ADX ≥': true } },
  { id: 'sl12', name: 'SL 1,2×ATR', desc: 'SL más ajustado (por defecto 1,5×ATR)', params: { 'Multiplicador ATR para SL': 1.2 } },
  { id: 'sl20', name: 'SL 2×ATR', desc: 'SL con más margen (por defecto 1,5×ATR)', params: { 'Multiplicador ATR para SL': 2 } },
  { id: 'tp2-15', name: 'TP2 a 1,5× el SL', desc: 'Objetivo final más cerca (por defecto 2×)', params: { 'Multiplicador TP2 (x distancia SL)': 1.5 } },
  { id: 'tp2-30', name: 'TP2 a 3× el SL', desc: 'Objetivo final más lejos (por defecto 2×)', params: { 'Multiplicador TP2 (x distancia SL)': 3 } },
  { id: 'part0', name: 'Sin cierre parcial en TP1', desc: 'Toda la posición va a TP2 o SL', params: { 'A) % a cerrar en TP1 (0 = no indicar)': 0 } },
  { id: 'part75', name: 'Cerrar 75 % en TP1', desc: 'Asegura más en TP1 (por defecto 50 %)', params: { 'A) % a cerrar en TP1 (0 = no indicar)': 75 } },
  { id: 'adx15', name: 'ADX mínimo 15', desc: 'Más señales, con tendencia más floja', params: { 'ADX mínimo': 15 } },
  { id: 'adx30', name: 'ADX mínimo 30', desc: 'Solo con tendencia fuerte', params: { 'ADX mínimo': 30 } },
  { id: 'break', name: 'Ruptura de la EMA 200', desc: 'Entrada extra cuando rompe la EMA 200 con ADX subiendo', params: { 'Entrada extra por RUPTURA de la EMA 200 (ADX > mínimo y subiendo)': true } },
  { id: 'avoid', name: 'Evitar zonas H4 en contra', desc: 'No entra si hay zona o liquidez H4 antes del TP1', params: { 'No entrar si hay zona/liquidez H4 en contra antes del TP1': true } },
  { id: 'news', name: 'Evitar franjas de noticias', desc: 'Datos de EE. UU. y FOMC', params: { 'Evitar franjas de noticias (hora UTC, todos los días)': true } },
  { id: 'adx25', name: 'ADX mínimo 25', desc: 'Solo con tendencia más clara (por defecto 20)', params: { 'ADX mínimo': 25 } },
  { id: 'flex', name: 'Marco mayor flexible', desc: 'Opera también con H4 neutral (nunca en contra)', params: { 'Flexible: operar también con el marco mayor NEUTRAL (nunca en contra)': true } },
  { id: 'htf-h1', name: 'Marco mayor H1', desc: 'La tendencia se mira en H1 en vez de H4', params: { 'Tendencia del marco mayor (nunca en contra)': 'H1' } },
  { id: 'sess', name: 'Solo Londres + Nueva York', desc: 'De 08:00 a 17:00 UTC', params: { 'Operar solo Londres + Nueva York (08:00-17:00 UTC)': true } },
];

/** Variantes del motor común de las estrategias nuevas (strategies.ts) */
const ENGINE_V: Variant[] = [
  { id: 'rr15', name: 'Objetivo 1,5R', desc: 'TP más cerca: más aciertos, menos ganancia por operación', params: { 'Objetivo (R = veces el riesgo)': 1.5 } },
  { id: 'rr3', name: 'Objetivo 3R', desc: 'TP más lejos: menos aciertos, más ganancia por operación', params: { 'Objetivo (R = veces el riesgo)': 3 } },
  { id: 'be1', name: 'Break Even a 1R', desc: 'El SL pasa a la entrada al ir ganando 1 vez el riesgo', params: { 'Break Even al ir ganando (R, 0 = no)': 1 } },
  { id: 'htf-h1', name: 'Tendencia de H1 a favor', desc: 'Solo a favor de la EMA 200 de H1', params: { 'Tendencia del marco mayor a favor (EMA 200)': 'H1' } },
  { id: 'htf-h4', name: 'Tendencia de H4 a favor', desc: 'Solo a favor de la EMA 200 de H4', params: { 'Tendencia del marco mayor a favor (EMA 200)': 'H4' } },
  { id: 'sess', name: 'Solo Londres + Nueva York', desc: 'Señales de 07:00 a 17:00 UTC', params: { 'Solo Londres + Nueva York (07:00-17:00 UTC)': true } },
  { id: 'news', name: 'Evitar datos de EE. UU.', desc: 'Sin señales de 12:00 a 14:59 UTC', params: { 'Evitar 12:00-14:59 UTC (datos de EE. UU.)': true } },
  { id: 'slmax2', name: 'SL máximo 2×ATR', desc: 'Descarta operaciones con el SL muy lejos', params: { 'SL máximo (×ATR, 0 = sin tope)': 2 } },
  { id: 'slmin1', name: 'SL mínimo 1×ATR', desc: 'Descarta operaciones con el SL muy pegado', params: { 'SL mínimo (×ATR)': 1 } },
];
const BREAKOUT: Variant[] = [
  { id: 'sl-opp', name: 'SL al otro lado del rango', desc: 'Más margen que el SL en la mitad del rango', params: { 'SL en': 'Lado contrario del rango' } },
  { id: 'last10', name: 'Entrar solo hasta las 10:00 UTC', desc: 'Solo rupturas tempranas (por defecto hasta las 12:00)', params: { 'Última hora para entrar (UTC)': 10 } },
  { id: 'last15', name: 'Entrar hasta las 15:00 UTC', desc: 'También rupturas en la apertura de Nueva York', params: { 'Última hora para entrar (UTC)': 15 } },
  { id: 'rmin100', name: 'Rango mínimo 100 pips', desc: 'Descarta días con Asia demasiado estrecha', params: { 'Rango mínimo (pips)': 100 } },
  { id: 'rmax200', name: 'Rango máximo 200 pips', desc: 'Descarta días con Asia demasiado ancha', params: { 'Rango máximo (pips)': 200 } },
  { id: 'buf25', name: 'Ruptura más clara', desc: 'Margen de ruptura 0,25×ATR (por defecto 0,1)', params: { 'Margen de la ruptura (×ATR)': 0.25 } },
  { id: 'noexit', name: 'Sin cierre a las 20:00 UTC', desc: 'La operación sigue hasta SL o TP', params: { 'Cerrar la operación a esta hora UTC (-1 = no)': -1 } },
  { id: 'exit16', name: 'Cerrar a las 16:00 UTC', desc: 'Cierra antes de la tarde americana', params: { 'Cerrar la operación a esta hora UTC (-1 = no)': 16 } },
  ...ENGINE_V.filter((v) => v.id !== 'sess'),
];
const PULLBACK: Variant[] = [
  { id: 'adx25', name: 'ADX mínimo 25', desc: 'Solo con tendencia clara (por defecto 18)', params: { 'ADX mínimo (0 = sin filtro)': 25 } },
  { id: 'adx0', name: 'Sin filtro de ADX', desc: 'Más señales', params: { 'ADX mínimo (0 = sin filtro)': 0 } },
  { id: 'rsi40', name: 'RSI más enfriado (40)', desc: 'Retrocesos más profundos', params: { 'RSI enfriado (compra < nivel; venta > 100 - nivel)': 40 } },
  { id: 'rsi50', name: 'RSI enfriado 50', desc: 'Retrocesos más suaves, más señales', params: { 'RSI enfriado (compra < nivel; venta > 100 - nivel)': 50 } },
  { id: 'look10', name: 'Buscar el retroceso en 10 velas', desc: 'Por defecto 5', params: { 'Velas para buscar el retroceso': 10 } },
  { id: 'swing10', name: 'SL bajo el mínimo de 10 velas', desc: 'SL más protegido (por defecto 5)', params: { 'Velas para el mínimo/máximo del SL': 10 } },
  { id: 'slbuf5', name: 'Margen del SL 0,5×ATR', desc: 'Por defecto 0,3', params: { 'Margen del SL (×ATR)': 0.5 } },
  { id: 'ema50', name: 'Retroceso a la EMA 50', desc: 'Retroceso más profundo que a la EMA 21', params: { 'EMA del retroceso': 50 } },
  ...ENGINE_V,
];
const REVERSION: Variant[] = [
  { id: 'tgt-r', name: 'Objetivo por múltiplo del riesgo', desc: 'TP a 1,5R en vez de la banda media', params: { Objetivo: 'Múltiplo del riesgo' } },
  { id: 'adx20', name: 'ADX máximo 20', desc: 'Solo en mercado muy lateral', params: { 'ADX máximo (mercado lateral)': 20 } },
  { id: 'adx35', name: 'ADX máximo 35', desc: 'Más señales', params: { 'ADX máximo (mercado lateral)': 35 } },
  { id: 'bb25', name: 'Bandas a 2,5 desviaciones', desc: 'Extremos más claros', params: { 'Bollinger: desviaciones': 2.5 } },
  { id: 'rsi25', name: 'RSI 25 / 75', desc: 'Sobreventa y sobrecompra más fuertes', params: { 'RSI sobrevendido (venta: 100 - nivel)': 25 } },
  { id: 'rsi35', name: 'RSI 35 / 65', desc: 'Más señales', params: { 'RSI sobrevendido (venta: 100 - nivel)': 35 } },
  { id: 'slbuf5', name: 'Margen del SL 0,5×ATR', desc: 'Por defecto 0,3', params: { 'Margen del SL (×ATR)': 0.5 } },
  { id: 'minrr12', name: 'Beneficio mínimo 1,2R', desc: 'Solo si la banda media queda lejos', params: { 'Beneficio mínimo hasta la banda media (R)': 1.2 } },
  ...ENGINE_V.filter((v) => !v.id.startsWith('rr')),
];

const BY_SCRIPT: Record<string, Variant[]> = {
  'ind-xau-usts-lite': USTS,
  'ind-xau-ema-rsi-adx': EMA,
  'ind-xau-london-breakout': BREAKOUT,
  'ind-xau-trend-pullback': PULLBACK,
  'ind-xau-mean-reversion': REVERSION,
};

/** Variantes conocidas para un script (por id del integrado o, si es una copia, por su nombre) */
export function variantsFor(scriptId: string, name: string): Variant[] {
  if (BY_SCRIPT[scriptId]) return BY_SCRIPT[scriptId];
  if (/smart trading/i.test(name)) return USTS;
  if (/ema rsi adx/i.test(name)) return EMA;
  if (/ruptura de londres/i.test(name)) return BREAKOUT;
  if (/pullback de tendencia/i.test(name)) return PULLBACK;
  if (/reversi[oó]n a la media/i.test(name)) return REVERSION;
  return [];
}

/** ¿Los ajustes actuales ya incluyen todo lo que cambia la variante? */
export function alreadyApplied(current: Params, v: Variant): boolean {
  return Object.entries(v.params).every(([k, x]) => current[k] === x);
}

/** Variantes que no tocan los mismos ajustes se pueden combinar */
export function combinable(list: Variant[]): boolean {
  const keys = new Set<string>();
  for (const v of list) for (const k of Object.keys(v.params)) { if (keys.has(k)) return false; keys.add(k); }
  return true;
}

export function combine(list: Variant[]): Variant {
  return {
    id: 'combo-' + list.map((v) => v.id).join('+'),
    name: 'Combinada: ' + list.map((v) => v.name).join(' + '),
    desc: 'Junta las mejoras que han funcionado por separado',
    params: Object.assign({}, ...list.map((v) => v.params)),
  };
}

/** Nombres de los inputs de «Filtros extra» (iguales en todos los indicadores de Mis indicadores) */
export const XF = {
  dir: 'Dirección de las operaciones',
  hours: 'Horas sin operar (UTC, p. ej. 13,14,20)',
  days: 'Días sin operar (lu,ma,mi,ju,vi)',
} as const;
export const DAY_CODES = ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sa'];
export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
