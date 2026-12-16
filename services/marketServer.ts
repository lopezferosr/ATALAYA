/**
 * Lógica de servidor de /api/market: Twelve Data (con API key) y Yahoo Finance
 * (respaldo gratuito sin configuración). Sólo se importa desde la API Route.
 */
import type { Candle, Timeframe } from '@/types';
import { pickBase, tfFactor } from '@/utils/timeframes';
import { aggregateCandles } from '@/utils/candles';

export type FeedProvider = 'twelvedata' | 'yahoo' | 'spot' | 'oanda' | 'capital';

export interface HistoryResponse {
  provider: FeedProvider;
  symbol: string;
  candles: Candle[];
  /** origen del precio spot (Swissquote / gold-api.com) */
  source?: string;
  /** base spot − futuro sumada a las velas (solo provider 'spot') */
  basis?: number;
  warning?: string;
}

export interface PriceResponse {
  provider: FeedProvider;
  symbol: string;
  price: number;
  prevClose: number | null;
  marketOpen: boolean;
  time: number;
  source?: string;
  warning?: string;
}

// ─── Caché en memoria (compartida por todas las pestañas/gráficos) ──
const cache = new Map<string, { exp: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value as T;
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = fn()
    .then((v) => {
      cache.set(key, { exp: Date.now() + ttlMs, value: v });
      if (cache.size > 500) {
        const now = Date.now();
        for (const [k, e] of cache) if (e.exp < now) cache.delete(k);
      }
      return v;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// ─── Twelve Data ────────────────────────────────────────────────────
// Las URLs base se pueden sobrescribir por entorno (útil para tests con un servidor simulado)
const TD = process.env.TWELVEDATA_BASE_URL || 'https://api.twelvedata.com';
/** Intervalos nativos de Twelve Data; el resto (3m, 45m, 6h, 8h, 3D, 2W…) se agrega desde la base compatible */
const TD_NATIVE: Partial<Record<Timeframe, string>> = {
  '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1h', '2h': '2h', '4h': '4h',
  '1D': '1day', '1W': '1week', '1M': '1month',
};

interface TdError { status?: string; code?: number; message?: string }

async function tdFetch<T>(path: string, key: string): Promise<T> {
  const res = await fetch(`${TD}${path}${path.includes('?') ? '&' : '?'}apikey=${encodeURIComponent(key)}`, { cache: 'no-store' });
  const json = (await res.json()) as T & TdError;
  if (json.status === 'error' || (json.code && json.code >= 400)) {
    throw new Error(`Twelve Data ${json.code ?? res.status}: ${json.message ?? 'error'}`);
  }
  return json;
}

function parseTdDate(s: string): number {
  return Math.floor(Date.parse(s.length <= 10 ? `${s}T00:00:00Z` : `${s.replace(' ', 'T')}Z`) / 1000);
}

export async function tdHistory(tdSymbol: string, tf: Timeframe, limit: number, key: string): Promise<Candle[]> {
  const nativeTf = pickBase(tf, Object.keys(TD_NATIVE) as Timeframe[]);
  const interval = TD_NATIVE[nativeTf]!;
  const factor = tfFactor(tf, nativeTf);
  const size = Math.min(5000, Math.ceil(limit * factor * 1.15) + factor);
  return cached(`td:h:${tdSymbol}:${tf}:${size}:${key.slice(-6)}`, 20_000, async () => {
    const json = await tdFetch<{ values?: { datetime: string; open: string; high: string; low: string; close: string; volume?: string }[] }>(
      `/time_series?symbol=${encodeURIComponent(tdSymbol)}&interval=${interval}&outputsize=${size}&timezone=UTC&order=ASC`,
      key,
    );
    const candles: Candle[] = (json.values ?? []).map((v) => ({
      time: parseTdDate(v.datetime),
      open: +v.open, high: +v.high, low: +v.low, close: +v.close,
      volume: v.volume ? +v.volume : 0,
    }));
    if (candles.length === 0) throw new Error('Twelve Data: sin velas');
    // agregamos siempre: alinea a la temporalidad y une 6×1h → 6h, 3×15m → 45m, 3×1D → 3D…
    return aggregateCandles(candles, tf).slice(-limit);
  });
}

export async function tdPrice(tdSymbol: string, key: string, ttlMs: number) {
  const price = await cached(`td:p:${tdSymbol}:${key.slice(-6)}`, ttlMs, async () => {
    const j = await tdFetch<{ price?: string }>(`/price?symbol=${encodeURIComponent(tdSymbol)}`, key);
    if (!j.price) throw new Error('Twelve Data: sin precio');
    return +j.price;
  });
  // cierre previo y estado del mercado: cambian poco, caché larga (ahorra créditos)
  const quote = await cached(`td:q:${tdSymbol}:${key.slice(-6)}`, 10 * 60_000, async () => {
    const j = await tdFetch<{ previous_close?: string; is_market_open?: boolean }>(`/quote?symbol=${encodeURIComponent(tdSymbol)}`, key);
    return { prevClose: j.previous_close ? +j.previous_close : null, open: j.is_market_open ?? true };
  }).catch(() => ({ prevClose: null, open: true }));
  return { price, prevClose: quote.prevClose, marketOpen: quote.open };
}

// ─── Yahoo Finance (gratuito, sin API key) ──────────────────────────
const YF = process.env.YAHOO_CHART_BASE_URL || 'https://query1.finance.yahoo.com/v8/finance/chart';
/** [intervalo Yahoo, rango, temporalidad nativa] para las temporalidades integradas */
const YF_INTERVAL: Partial<Record<Timeframe, [string, string, Timeframe]>> = {
  '1m': ['1m', '5d', '1m'], '3m': ['1m', '5d', '1m'], '5m': ['5m', '10d', '5m'], '15m': ['15m', '30d', '15m'],
  '30m': ['30m', '60d', '30m'], '1h': ['60m', '90d', '1h'], '2h': ['60m', '180d', '1h'], '4h': ['60m', '1y', '1h'],
  '6h': ['60m', '1y', '1h'], '12h': ['60m', '2y', '1h'], '1D': ['1d', '5y', '1D'], '1W': ['1wk', '20y', '1W'],
  '1M': ['1mo', 'max', '1M'],
};
/** Bases de Yahoo para temporalidades personalizadas, con el rango máximo que admite cada intervalo */
const YF_BASES: Partial<Record<Timeframe, [string, string]>> = {
  '1m': ['1m', '5d'], '5m': ['5m', '60d'], '15m': ['15m', '60d'], '30m': ['30m', '60d'], '1h': ['60m', '2y'],
  '1D': ['1d', '10y'], '1W': ['1wk', '20y'], '1M': ['1mo', 'max'],
};

/** Rango máximo que Yahoo sirve para cada intervalo (historial «profundo» para el probador) */
const YF_MAX_RANGE: Record<string, string> = { '1m': '7d', '5m': '60d', '15m': '60d', '30m': '60d', '60m': '730d', '1d': 'max', '1wk': 'max', '1mo': 'max' };

function yfPlan(tf: Timeframe): [string, string, Timeframe] {
  const builtIn = YF_INTERVAL[tf];
  if (builtIn) return builtIn;
  const base = pickBase(tf, Object.keys(YF_BASES) as Timeframe[]);
  const [interval, range] = YF_BASES[base]!;
  return [interval, range, base];
}

interface YahooChart {
  chart: {
    result?: {
      meta: { regularMarketPrice?: number; chartPreviousClose?: number; previousClose?: number; regularMarketTime?: number };
      timestamp?: number[];
      indicators: { quote: { open: (number | null)[]; high: (number | null)[]; low: (number | null)[]; close: (number | null)[]; volume?: (number | null)[] }[] };
    }[];
    error?: { description?: string } | null;
  };
}

async function yfFetch(symbol: string, interval: string, range: string): Promise<NonNullable<YahooChart['chart']['result']>[number]> {
  // range = «p<inicio>-<fin>» (segundos): ventana concreta con period1/period2
  const win = /^p(\d+)-(\d+)$/.exec(range);
  const q = win ? `period1=${win[1]}&period2=${win[2]}` : `range=${range}`;
  const res = await fetch(`${YF}/${encodeURIComponent(symbol)}?interval=${interval}&${q}&includePrePost=false`, {
    cache: 'no-store',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Atalaya/1.0)', Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Yahoo Finance respondió ${res.status}`);
  const json = (await res.json()) as YahooChart;
  const r = json.chart.result?.[0];
  if (!r) throw new Error(`Yahoo Finance: ${json.chart.error?.description ?? 'sin datos'}`);
  return r;
}

export async function yfHistory(yfSymbol: string, tf: Timeframe, limit: number, deep = false): Promise<Candle[]> {
  const [interval, normalRange, nativeTf] = yfPlan(tf);
  const range = deep ? YF_MAX_RANGE[interval] ?? normalRange : normalRange;
  return cached(`yf:h:${yfSymbol}:${tf}:${range}`, 30_000, async () => {
    const toRaw = (r: Awaited<ReturnType<typeof yfFetch>>) => {
      const q = r.indicators.quote[0];
      const ts = r.timestamp ?? [];
      const out: Candle[] = [];
      for (let i = 0; i < ts.length; i++) {
        const o = q.open[i], h = q.high[i], l = q.low[i], c = q.close[i];
        if (o == null || h == null || l == null || c == null) continue;
        out.push({ time: ts[i], open: o, high: h, low: l, close: c, volume: q.volume?.[i] ?? 0 });
      }
      return out;
    };
    let raw: Candle[];
    if (deep && interval === '1m') {
      // Yahoo da velas de 1 minuto de los últimos 30 días, pero como mucho 7 días por petición
      const now = Math.floor(Date.now() / 1000), D = 86_400;
      const wins = [0, 1, 2, 3].map((k) => [now - (k + 1) * 7 * D, now - k * 7 * D] as const);
      const parts = await Promise.all(wins.map(([a, b], k) => yfFetch(yfSymbol, interval, `p${a}-${b}`).then(toRaw).catch((e) => { if (k === 0) throw e; return [] as Candle[]; })));
      const seen = new Set<number>();
      raw = parts.reverse().flat().filter((c) => !seen.has(c.time) && (seen.add(c.time), true)).sort((a, b) => a.time - b.time);
    } else {
      raw = toRaw(await yfFetch(yfSymbol, interval, range));
    }
    if (raw.length === 0) throw new Error('Yahoo Finance: sin velas');
    // Velas D/W de Yahoo empiezan a las 22-23h UTC del día anterior: desplazamos 6h antes de alinear
    const shift = nativeTf === '1D' || nativeTf === '1W' || nativeTf === '1M' ? 6 * 3600 : 0;
    return aggregateCandles(raw, tf, shift).slice(-limit);
  });
}

export async function yfPrice(yfSymbol: string) {
  return cached(`yf:p:${yfSymbol}`, 4_000, async () => {
    const r = await yfFetch(yfSymbol, '1m', '1d');
    const q = r.indicators.quote[0];
    let last: number | null = r.meta.regularMarketPrice ?? null;
    // el último cierre de 1m suele ser más reciente que regularMarketPrice
    for (let i = q.close.length - 1; i >= 0; i--) {
      if (q.close[i] != null) { last = q.close[i]; break; }
    }
    if (last == null) throw new Error('Yahoo Finance: sin precio');
    const t = r.meta.regularMarketTime ?? 0;
    return {
      price: last,
      prevClose: r.meta.previousClose ?? r.meta.chartPreviousClose ?? null,
      // si no hay cotizaciones en 15 min consideramos el mercado cerrado (fines de semana, festivos)
      marketOpen: Date.now() / 1000 - t < 15 * 60,
    };
  });
}

// ─── Spot real de metales sin API key ───────────────────────────────
// Precio: feed público de Swissquote (bid/ask del spot XAU/USD), con gold-api.com
// de respaldo. Historial: futuros de Yahoo (GC=F / SI=F) desplazados por la
// diferencia actual spot − futuro (base), para que velas y precio vivo casen.
const SQ = process.env.SWISSQUOTE_BASE_URL || 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument';
const GA = process.env.GOLDAPI_BASE_URL || 'https://api.gold-api.com/price';

interface SqPlatform { ts?: number; spreadProfilePrices?: { bid?: number; ask?: number }[] }

export async function spotPrice(sqPair: string, gaCode: string): Promise<{ price: number; source: string; ts: number }> {
  return cached(`spot:${sqPair}`, 3_000, async () => {
    try {
      const res = await fetch(`${SQ}/${sqPair}`, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Atalaya/1.0)' } });
      if (!res.ok) throw new Error(`Swissquote ${res.status}`);
      const data = (await res.json()) as SqPlatform[];
      for (const p of Array.isArray(data) ? data : []) {
        const q = p.spreadProfilePrices?.find((x) => typeof x.bid === 'number' && typeof x.ask === 'number');
        if (q) return { price: (q.bid! + q.ask!) / 2, source: 'Swissquote', ts: Math.floor((p.ts ?? Date.now()) / 1000) };
      }
      throw new Error('Swissquote: sin cotización');
    } catch {
      const res = await fetch(`${GA}/${gaCode}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`gold-api ${res.status}`);
      const j = (await res.json()) as { price?: number; updatedAt?: string };
      if (typeof j.price !== 'number') throw new Error('gold-api: sin precio');
      return { price: j.price, source: 'gold-api.com', ts: j.updatedAt ? Math.floor(Date.parse(j.updatedAt) / 1000) : Math.floor(Date.now() / 1000) };
    }
  });
}

/** Base spot − futuro (se recalcula cada minuto) */
async function spotBasis(yfSymbol: string, sqPair: string, gaCode: string): Promise<{ basis: number; source: string }> {
  return cached(`basis:${yfSymbol}:${sqPair}`, 60_000, async () => {
    const [spot, fut] = await Promise.all([spotPrice(sqPair, gaCode), yfPrice(yfSymbol)]);
    return { basis: spot.price - fut.price, source: spot.source };
  });
}

export async function spotHistory(yfSymbol: string, sqPair: string, gaCode: string, tf: Timeframe, limit: number, deep = false) {
  const [candles, b] = await Promise.all([yfHistory(yfSymbol, tf, limit, deep), spotBasis(yfSymbol, sqPair, gaCode)]);
  return {
    candles: candles.map((c) => ({ ...c, open: c.open + b.basis, high: c.high + b.basis, low: c.low + b.basis, close: c.close + b.basis })),
    source: b.source,
    basis: b.basis,
  };
}

export async function spotLive(yfSymbol: string, sqPair: string, gaCode: string) {
  const [spot, fut, b] = await Promise.all([spotPrice(sqPair, gaCode), yfPrice(yfSymbol).catch(() => null), spotBasis(yfSymbol, sqPair, gaCode).catch(() => null)]);
  const now = Date.now() / 1000;
  return {
    price: spot.price,
    prevClose: fut?.prevClose != null && b ? fut.prevClose + b.basis : null,
    marketOpen: now - spot.ts < 15 * 60,
    source: spot.source,
  };
}
