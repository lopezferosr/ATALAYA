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

const BY_SCRIPT: Record<string, Variant[]> = {
  'ind-xau-usts-lite': USTS,
  'ind-xau-ema-rsi-adx': EMA,
};

/** Variantes conocidas para un script (por id del integrado o, si es una copia, por su nombre) */
export function variantsFor(scriptId: string, name: string): Variant[] {
  if (BY_SCRIPT[scriptId]) return BY_SCRIPT[scriptId];
  if (/smart trading/i.test(name)) return USTS;
  if (/ema rsi adx/i.test(name)) return EMA;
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

/** Nombres de los inputs de «Filtros extra» (iguales en los dos indicadores) */
export const XF = {
  dir: 'Dirección de las operaciones',
  hours: 'Horas sin operar (UTC, p. ej. 13,14,20)',
  days: 'Días sin operar (lu,ma,mi,ju,vi)',
} as const;
export const DAY_CODES = ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sa'];
export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
