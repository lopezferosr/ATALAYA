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
  { id: 'score80', name: 'Puntuación mínima 80', desc: 'Algo más de señales que el mínimo por defecto', params: { 'Puntuación mínima personalizada': true, 'Mínimo': 80 } },
  { id: 'be', name: 'Breakeven tras TP1', desc: 'El SL pasa a la entrada al tocar TP1', params: { 'Mover el SL a breakeven tras TP1 (si no, el SL queda fijo)': true } },
  { id: 'tp-short', name: 'Objetivos cortos', desc: 'TP1 0,75R · TP2 1,5R · TP3 2,25R', params: { 'TP1 (R)': 0.75, 'TP2 (R)': 1.5, 'TP3 (R)': 2.25 } },
  { id: 'tp-long', name: 'Objetivos largos', desc: 'TP1 1,5R · TP2 3R · TP3 4,5R', params: { 'TP1 (R)': 1.5, 'TP2 (R)': 3, 'TP3 (R)': 4.5 } },
  { id: 'sl-wide', name: 'SL con más margen', desc: 'Margen de seguridad del SL 0,5×ATR (en vez de 0,25)', params: { 'Margen de seguridad del SL (×ATR)': 0.5 } },
  { id: 'macro', name: 'Evitar datos macro', desc: 'Sin señales nuevas a la hora de los datos de EE. UU.', params: { 'Evitar horas de datos macro de EE. UU. (todos los días)': true } },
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
