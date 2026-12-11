import type { TimezoneId } from '@/types';

export function formatPrice(value: number, precision: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}

export function formatNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('es-ES', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function guessPrecision(price: number): number {
  if (price >= 1000) return 2;
  if (price >= 10) return 3;
  if (price >= 1) return 4;
  if (price >= 0.01) return 5;
  return 8;
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function getFmt(tz: TimezoneId, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const k = tz + JSON.stringify(opts);
  let f = fmtCache.get(k);
  if (!f) {
    f = new Intl.DateTimeFormat('es-ES', { timeZone: tz, hour12: false, ...opts });
    fmtCache.set(k, f);
  }
  return f;
}

export function formatDateTime(tsSec: number, tz: TimezoneId, withTime = true): string {
  return getFmt(
    tz,
    withTime
      ? { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }
      : { day: '2-digit', month: 'short', year: 'numeric' },
  ).format(new Date(tsSec * 1000));
}

/** Formateadores de marcas del eje temporal según el tipo de marca de lightweight-charts */
export function formatTick(tsSec: number, tickType: number, tz: TimezoneId): string {
  const d = new Date(tsSec * 1000);
  switch (tickType) {
    case 0: // Year
      return getFmt(tz, { year: 'numeric' }).format(d);
    case 1: // Month
      return getFmt(tz, { month: 'short' }).format(d);
    case 2: // DayOfMonth
      return getFmt(tz, { day: 'numeric' }).format(d);
    case 3: // Time
      return getFmt(tz, { hour: '2-digit', minute: '2-digit' }).format(d);
    default: // TimeWithSeconds
      return getFmt(tz, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(d);
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6 && h.length !== 3) return hex;
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
