/** Formatos en español (servidor y cliente). */

export function money(n: number | null | undefined, currency = 'EUR') {
  if (n == null || !Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
}

export function pct(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return '—';
  return `${n.toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** ROAS con coma decimal: 2,28× */
export const roasFmt = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×`);
