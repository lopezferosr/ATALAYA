import type { Timeframe } from '@/types';

export const TIMEFRAMES: Timeframe[] = [
  '1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1D', '1W',
];

export const TF_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '3m': 180,
  '5m': 300,
  '15m': 900,
  '30m': 1800,
  '1h': 3600,
  '2h': 7200,
  '4h': 14400,
  '6h': 21600,
  '12h': 43200,
  '1D': 86400,
  '1W': 604800,
};

/** 1970-01-05 fue lunes: las semanas (como en Binance) empiezan el lunes 00:00 UTC */
const WEEK_OFFSET = 4 * 86400;

/** Alinea un timestamp (s) al inicio de su vela */
export function alignTime(ts: number, tf: Timeframe): number {
  const s = TF_SECONDS[tf];
  if (tf === '1W') return Math.floor((ts - WEEK_OFFSET) / s) * s + WEEK_OFFSET;
  return Math.floor(ts / s) * s;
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
