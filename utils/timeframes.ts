import type { Timeframe, TimeframeUnit } from '@/types';

/** Temporalidades integradas (el usuario puede crear otras: 2m, 7m, 45m, 8h, 3D, 2W, 3M…) */
export const TIMEFRAMES: Timeframe[] = [
  '1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1D', '1W', '1M',
];

export const UNIT_SECONDS: Record<TimeframeUnit, number> = {
  m: 60, h: 3600, D: 86400, W: 604800, M: 30 * 86400,
};

export const UNIT_LABEL: Record<TimeframeUnit, [string, string]> = {
  m: ['minuto', 'minutos'], h: ['hora', 'horas'], D: ['día', 'días'], W: ['semana', 'semanas'], M: ['mes', 'meses'],
};

/** Máximo de cada unidad al crear una temporalidad personalizada */
export const UNIT_MAX: Record<TimeframeUnit, number> = { m: 1440, h: 168, D: 365, W: 52, M: 12 };

const RE = /^([1-9]\d{0,3})(m|h|D|W|M)$/;

export function parseTf(tf: string): { n: number; unit: TimeframeUnit } | null {
  const m = RE.exec(tf);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] as TimeframeUnit;
  if (n > UNIT_MAX[unit]) return null;
  return { n, unit };
}

export const isValidTf = (tf: string): tf is Timeframe => parseTf(tf) !== null;

/** Duración nominal en segundos (los meses cuentan como 30 días; sólo para estimaciones) */
export function tfSeconds(tf: Timeframe): number {
  const p = parseTf(tf);
  return p ? p.n * UNIT_SECONDS[p.unit] : 60;
}

/** Normaliza lo que escribe el usuario: 60m → 1h, 24h → 1D, 7D → 1W */
export function normalizeTf(n: number, unit: TimeframeUnit): Timeframe {
  if (unit === 'm' && n % 60 === 0 && n / 60 <= UNIT_MAX.h) return normalizeTf(n / 60, 'h');
  if (unit === 'h' && n % 24 === 0) return normalizeTf(n / 24, 'D');
  if (unit === 'D' && n % 7 === 0) return normalizeTf(n / 7, 'W');
  return `${n}${unit}` as Timeframe;
}

/** 1970-01-05 fue lunes: las semanas (como en Binance) empiezan el lunes 00:00 UTC */
const WEEK_OFFSET = 4 * 86400;
const DAY = 86400;

/**
 * Alinea un timestamp (s) al inicio de su vela.
 * - Intradía: anclado al inicio del día UTC (como TradingView), así 7m o 5h
 *   reinician cada día y la última vela del día puede ser más corta.
 * - Días: múltiplos desde el epoch · Semanas: desde el lunes · Meses: calendario.
 */
export function alignTime(ts: number, tf: Timeframe): number {
  const p = parseTf(tf) ?? { n: 1, unit: 'm' as const };
  const s = p.n * UNIT_SECONDS[p.unit];
  switch (p.unit) {
    case 'm':
    case 'h': {
      if (s >= DAY) return Math.floor(ts / s) * s;
      const day = Math.floor(ts / DAY) * DAY;
      return day + Math.floor((ts - day) / s) * s;
    }
    case 'D':
      return Math.floor(ts / s) * s;
    case 'W':
      return Math.floor((ts - WEEK_OFFSET) / s) * s + WEEK_OFFSET;
    case 'M': {
      const d = new Date(ts * 1000);
      const idx = d.getUTCFullYear() * 12 + d.getUTCMonth();
      const start = Math.floor(idx / p.n) * p.n;
      return Date.UTC(Math.floor(start / 12), start % 12, 1) / 1000;
    }
  }
}

/** Fin (exclusivo) de la vela que empieza en `start` */
export function tfEnd(start: number, tf: Timeframe): number {
  const p = parseTf(tf) ?? { n: 1, unit: 'm' as const };
  if (p.unit === 'M') {
    const d = new Date(start * 1000);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + p.n, 1) / 1000;
  }
  const s = p.n * UNIT_SECONDS[p.unit];
  if ((p.unit === 'm' || p.unit === 'h') && s < DAY) {
    const dayEnd = Math.floor(start / DAY) * DAY + DAY;
    return Math.min(start + s, dayEnd);
  }
  return start + s;
}

/** Inicio de la vela anterior */
export const prevBar = (start: number, tf: Timeframe) => alignTime(start - 1, tf);

/** Orden natural de temporalidades */
export const compareTf = (a: Timeframe, b: Timeframe) => tfSeconds(a) - tfSeconds(b);

/** Cuántas velas de `base` caben en una de `tf` (aprox. para meses) */
export const tfFactor = (tf: Timeframe, base: Timeframe) => Math.max(1, Math.ceil(tfSeconds(tf) / tfSeconds(base)));

/**
 * Elige la temporalidad nativa del proveedor desde la que construir `tf`:
 * la propia si existe; si no, la mayor que la divida exactamente y respete
 * su alineación (meses ← 1M o 1D, semanas ← 1W, días ← 1D, intradía ← minutos/horas
 * que dividan la duración y el día).
 */
export function pickBase(tf: Timeframe, natives: Timeframe[]): Timeframe {
  if (natives.includes(tf)) return tf;
  const p = parseTf(tf)!;
  const candidates = natives
    .filter((b) => {
      const q = parseTf(b)!;
      if (p.unit === 'M') return (q.unit === 'M' && p.n % q.n === 0) || b === '1D';
      if (q.unit === 'M') return false;
      if (p.unit === 'W') return (q.unit === 'W' && p.n % q.n === 0) || b === '1D';
      const bs = tfSeconds(b);
      const s = tfSeconds(tf);
      if (s % bs !== 0) return false;
      if (q.unit === 'D') return p.unit === 'D' && q.n === 1;
      if (q.unit === 'W') return false;
      // intradía anclado al día: la base también debe dividir el día
      return DAY % bs === 0;
    })
    .sort((a, b) => tfSeconds(b) - tfSeconds(a));
  return candidates[0] ?? natives[0];
}

export const nowSec = () => Math.floor(Date.now() / 1000);

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (d > 0) return `${d}d ${pad(h)}:${pad(m)}`;
  if (h > 0) return `${pad(h)}:${pad(m)}:${pad(sec)}`;
  return `${pad(m)}:${pad(sec)}`;
}

/** Nombre legible: «45 minutos», «1 mes» */
export function tfLongLabel(tf: Timeframe): string {
  const p = parseTf(tf);
  if (!p) return tf;
  return `${p.n} ${UNIT_LABEL[p.unit][p.n === 1 ? 0 : 1]}`;
}

/** Nombre corto estilo MetaTrader: 3m → M3, 1h → H1, 1D → D1, 1W → W1, 1M → MN1 */
export function tfShortLabel(tf: Timeframe): string {
  const p = parseTf(tf);
  if (!p) return tf;
  return p.unit === 'm' ? `M${p.n}` : p.unit === 'h' ? `H${p.n}` : p.unit === 'D' ? `D${p.n}` : p.unit === 'W' ? `W${p.n}` : `MN${p.n}`;
}
