/**
 * OANDA v20 (REST) para /api/market: precio y velas reales de bróker (XAU/USD spot, divisas, índices)
 * con el token personal del usuario. La cuenta demo (práctica) es gratuita.
 * Solo se importa desde la API Route: el token llega en la cabecera x-oanda-token y no se guarda aquí.
 */
import type { Candle, Timeframe } from '@/types';
import { pickBase, tfFactor } from '@/utils/timeframes';
import { aggregateCandles } from '@/utils/candles';

export type OandaEnv = 'practice' | 'live';

const BASE: Record<OandaEnv, string> = {
  practice: process.env.OANDA_PRACTICE_URL || 'https://api-fxpractice.oanda.com',
  live: process.env.OANDA_LIVE_URL || 'https://api-fxtrade.oanda.com',
};

/** Granularidades nativas de OANDA; el resto (3m, 45m…) se agrega desde la base compatible */
const NATIVE: Partial<Record<Timeframe, string>> = {
  '1m': 'M1', '2m': 'M2', '4m': 'M4', '5m': 'M5', '10m': 'M10', '15m': 'M15', '30m': 'M30',
  '1h': 'H1', '2h': 'H2', '3h': 'H3', '4h': 'H4', '6h': 'H6', '8h': 'H8', '12h': 'H12', '1D': 'D', '1W': 'W', '1M': 'M',
};
const MAX_COUNT = 5000;

interface OandaCandle { time: string; volume?: number; complete?: boolean; mid?: { o: string; h: string; l: string; c: string } }

const cache = new Map<string, { exp: number; value: unknown }>();
async function cached<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value as T;
  const v = await fn();
  cache.set(key, { exp: Date.now() + ttl, value: v });
  if (cache.size > 300) { const now = Date.now(); for (const [k, e] of cache) if (e.exp < now) cache.delete(k); }
  return v;
}

async function oandaFetch<T>(env: OandaEnv, path: string, token: string): Promise<T> {
  const res = await fetch(`${BASE[env]}${path}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, 'Accept-Datetime-Format': 'UNIX', 'Content-Type': 'application/json' },
  });
  if (res.status === 401 || res.status === 403) throw new Error(`OANDA: token no válido para la cuenta ${env === 'practice' ? 'demo' : 'real'}`);
  if (!res.ok) {
    let msg = '';
    try { msg = ((await res.json()) as { errorMessage?: string }).errorMessage ?? ''; } catch { /* sin cuerpo */ }
    throw new Error(`OANDA ${res.status}${msg ? `: ${msg}` : ''}`);
  }
  return (await res.json()) as T;
}

const toCandles = (list: OandaCandle[]): Candle[] => list
  .filter((c) => c.mid)
  .map((c) => ({ time: Math.floor(Number(c.time)), open: +c.mid!.o, high: +c.mid!.h, low: +c.mid!.l, close: +c.mid!.c, volume: c.volume ?? 0 }));

/** Velas alineadas a UTC (días a las 00:00 UTC, semanas en lunes), como el resto de Atalaya */
const ALIGN = 'price=M&alignmentTimezone=UTC&dailyAlignment=0&weeklyAlignment=Monday';

export async function oandaHistory(instrument: string, tf: Timeframe, limit: number, token: string, env: OandaEnv, deep = false): Promise<Candle[]> {
  const base = pickBase(tf, Object.keys(NATIVE) as Timeframe[]);
  const gran = NATIVE[base]!;
  const factor = tfFactor(tf, base);
  const need = Math.min(deep ? Math.min(20_000 * factor, MAX_COUNT * 12) : MAX_COUNT * 4, Math.ceil(limit * factor * 1.1) + factor);
  return cached(`oa:h:${env}:${instrument}:${tf}:${need}:${token.slice(-6)}`, 20_000, async () => {
    let rows: Candle[] = [];
    let to: number | null = null;
    // páginas de 5000 hacia atrás (deep: hasta 20 000 velas de la temporalidad pedida)
    for (let page = 0; page < 12 && rows.length < need; page++) {
      const count = Math.min(MAX_COUNT, need - rows.length);
      const q = `/v3/instruments/${encodeURIComponent(instrument)}/candles?granularity=${gran}&${ALIGN}&count=${count}${to !== null ? `&to=${to}` : ''}`;
      const j = await oandaFetch<{ candles?: OandaCandle[] }>(env, q, token);
      const got = toCandles(j.candles ?? []);
      if (got.length === 0) break;
      rows = [...got.filter((c) => to === null || c.time < to), ...rows];
      to = got[0].time;
      if (got.length < count) break;
    }
    if (rows.length === 0) throw new Error('OANDA: sin velas para ' + instrument);
    return aggregateCandles(rows, tf).slice(-limit);
  });
}

export async function oandaPrice(instrument: string, token: string, env: OandaEnv, ttlMs: number) {
  const last = await cached(`oa:p:${env}:${instrument}:${token.slice(-6)}`, ttlMs, async () => {
    const j = await oandaFetch<{ candles?: OandaCandle[] }>(env, `/v3/instruments/${encodeURIComponent(instrument)}/candles?granularity=S5&price=M&count=1`, token);
    const c = toCandles(j.candles ?? [])[0];
    if (!c) throw new Error('OANDA: sin precio');
    return c;
  });
  const prev = await cached(`oa:d:${env}:${instrument}:${token.slice(-6)}`, 10 * 60_000, async () => {
    const j = await oandaFetch<{ candles?: OandaCandle[] }>(env, `/v3/instruments/${encodeURIComponent(instrument)}/candles?granularity=D&${ALIGN}&count=2`, token);
    const cs = toCandles(j.candles ?? []);
    return cs.length >= 2 ? cs[cs.length - 2].close : null;
  }).catch(() => null);
  // si la última vela de 5 s tiene más de 15 min, el mercado está cerrado
  const age = Date.now() / 1000 - last.time;
  return { price: last.close, prevClose: prev, marketOpen: age < 15 * 60 };
}
