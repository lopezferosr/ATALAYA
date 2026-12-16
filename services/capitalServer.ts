/**
 * Capital.com (REST, open-api.capital.com) para /api/market: precio y velas de bróker (oro, plata,
 * divisas, índices) con la clave de API del propio usuario. La cuenta demo es gratuita y está
 * disponible en España (OANDA no abre demos allí).
 * Solo se importa desde la API Route: las credenciales llegan en cabeceras y solo se guardan aquí
 * los tokens de sesión (CST / X-SECURITY-TOKEN) en memoria, para no iniciar sesión en cada petición.
 */
import { createHash } from 'node:crypto';
import type { Candle, Timeframe } from '@/types';
import { pickBase, tfFactor, tfSeconds } from '@/utils/timeframes';
import { aggregateCandles } from '@/utils/candles';

export type CapitalEnv = 'demo' | 'live';
export interface CapitalCreds { apiKey: string; login: string; password: string; env: CapitalEnv }

const BASE: Record<CapitalEnv, string> = {
  demo: process.env.CAPITAL_DEMO_URL || 'https://demo-api-capital.backend-capital.com',
  live: process.env.CAPITAL_LIVE_URL || 'https://api-capital.backend-capital.com',
};

/** Resoluciones nativas de Capital.com; el resto (3m, 2h, 1M…) se agrega desde la base compatible */
const NATIVE: Partial<Record<Timeframe, string>> = {
  '1m': 'MINUTE', '5m': 'MINUTE_5', '15m': 'MINUTE_15', '30m': 'MINUTE_30',
  '1h': 'HOUR', '4h': 'HOUR_4', '1D': 'DAY', '1W': 'WEEK',
};
const MAX = 1000;

// ─── Sesión ─────────────────────────────────────────────────────────
interface Session { cst: string; xst: string; exp: number }
const sessions = new Map<string, Session>();
const logins = new Map<string, Promise<Session>>();
const IDLE_MS = 9 * 60_000; // Capital cierra la sesión tras 10 min sin uso

const credId = (c: CapitalCreds) => createHash('sha256').update(`${c.env}|${c.apiKey}|${c.login}|${c.password}`).digest('hex').slice(0, 24);

async function login(c: CapitalCreds): Promise<Session> {
  const res = await fetch(`${BASE[c.env]}/api/v1/session`, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'X-CAP-API-KEY': c.apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: c.login, password: c.password, encryptedPassword: false }),
  });
  if (!res.ok) {
    const code = await errorCode(res);
    const demo = c.env === 'demo' ? 'demo' : 'real';
    if (res.status === 429 || /too-many|rate/i.test(code)) throw new Error('Capital.com: demasiados inicios de sesión, espera unos minutos');
    if (/api.?key/i.test(code)) throw new Error(`Capital.com: clave de API no válida (${demo})`);
    if (res.status === 401 || /credentials|password|identifier/i.test(code)) throw new Error(`Capital.com: email o contraseña de la clave incorrectos (${demo})`);
    throw new Error(`Capital.com ${res.status}${code ? `: ${code}` : ''}`);
  }
  const cst = res.headers.get('CST');
  const xst = res.headers.get('X-SECURITY-TOKEN');
  if (!cst || !xst) throw new Error('Capital.com: la sesión no devolvió tokens');
  return { cst, xst, exp: Date.now() + IDLE_MS };
}

async function session(c: CapitalCreds, fresh = false): Promise<Session> {
  const id = credId(c);
  const s = sessions.get(id);
  if (!fresh && s && s.exp > Date.now()) return s;
  let p = logins.get(id);
  if (!p) {
    p = login(c).finally(() => logins.delete(id));
    logins.set(id, p);
  }
  const ns = await p;
  sessions.set(id, ns);
  if (sessions.size > 50) { const now = Date.now(); for (const [k, v] of sessions) if (v.exp < now) sessions.delete(k); }
  return ns;
}

async function errorCode(res: Response): Promise<string> {
  try { return ((await res.json()) as { errorCode?: string }).errorCode ?? ''; } catch { return ''; }
}

class NotFound extends Error {}

async function capFetch<T>(c: CapitalCreds, path: string): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const s = await session(c, attempt > 0);
    const res = await fetch(`${BASE[c.env]}${path}`, { cache: 'no-store', headers: { CST: s.cst, 'X-SECURITY-TOKEN': s.xst } });
    if (res.status === 401 && attempt === 0) { sessions.delete(credId(c)); continue; }
    if (!res.ok) {
      const code = await errorCode(res);
      if (res.status === 404 || /not-found|notfound/i.test(code)) throw new NotFound(code);
      throw new Error(`Capital.com ${res.status}${code ? `: ${code}` : ''}`);
    }
    s.exp = Date.now() + IDLE_MS;
    return (await res.json()) as T;
  }
  throw new Error('Capital.com: sesión rechazada');
}

// ─── Velas y precio ─────────────────────────────────────────────────
const cache = new Map<string, { exp: number; value: unknown }>();
async function cached<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value as T;
  const v = await fn();
  cache.set(key, { exp: Date.now() + ttl, value: v });
  if (cache.size > 300) { const now = Date.now(); for (const [k, e] of cache) if (e.exp < now) cache.delete(k); }
  return v;
}

interface BidAsk { bid?: number; ask?: number }
interface CapPrice { snapshotTimeUTC?: string; openPrice: BidAsk; highPrice: BidAsk; lowPrice: BidAsk; closePrice: BidAsk; lastTradedVolume?: number }

/** Precio medio (bid+ask)/2, como el resto de fuentes de bróker */
const mid = (p: BidAsk) => (p.bid != null && p.ask != null ? (p.bid + p.ask) / 2 : (p.bid ?? p.ask ?? NaN));
const isoUtc = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 19);

export const toCapitalCandles = (list: CapPrice[]): Candle[] => list
  .filter((p) => p.snapshotTimeUTC)
  .map((p) => ({
    time: Math.floor(Date.parse(`${p.snapshotTimeUTC}Z`) / 1000),
    open: mid(p.openPrice), high: mid(p.highPrice), low: mid(p.lowPrice), close: mid(p.closePrice),
    volume: p.lastTradedVolume ?? 0,
  }))
  .filter((c) => Number.isFinite(c.time) && Number.isFinite(c.close));

const keyTail = (c: CapitalCreds) => credId(c).slice(0, 10);

export async function capitalHistory(epic: string, tf: Timeframe, limit: number, c: CapitalCreds, deep = false): Promise<Candle[]> {
  const base = pickBase(tf, Object.keys(NATIVE) as Timeframe[]);
  const res = NATIVE[base]!;
  const factor = tfFactor(tf, base);
  const step = tfSeconds(base);
  const need = Math.min(deep ? 30_000 : 4_000, Math.ceil(limit * factor * 1.1) + factor);
  return cached(`cc:h:${c.env}:${epic}:${tf}:${need}:${keyTail(c)}`, 20_000, async () => {
    let rows: Candle[] = [];
    let to = Math.floor(Date.now() / 1000) + step;
    let empty = 0;
    // páginas de 1000 velas hacia atrás; los fines de semana/festivos dan páginas cortas o vacías
    const maxPages = Math.min(deep ? 36 : 12, Math.ceil((need / MAX) * 2) + 4);
    for (let page = 0; page < maxPages && rows.length < need; page++) {
      const from = to - MAX * step;
      let got: Candle[] = [];
      try {
        const j = await capFetch<{ prices?: CapPrice[] }>(c, `/api/v1/prices/${encodeURIComponent(epic)}?resolution=${res}&max=${MAX}&from=${isoUtc(from)}&to=${isoUtc(to)}`);
        got = toCapitalCandles(j.prices ?? []).filter((k) => k.time < to);
      } catch (e) {
        if (!(e instanceof NotFound)) { if (rows.length) break; throw e; }
      }
      if (got.length === 0) { if (++empty >= 3) break; } else empty = 0;
      rows = [...got, ...rows];
      to = got.length ? got[0].time : from;
    }
    if (rows.length === 0) throw new Error('Capital.com: sin velas para ' + epic);
    return aggregateCandles(rows, tf).slice(-limit);
  });
}

interface MarketResp { snapshot?: { bid?: number; offer?: number; netChange?: number; marketStatus?: string } }

export async function capitalPrice(epic: string, c: CapitalCreds, ttlMs: number) {
  const j = await cached(`cc:p:${c.env}:${epic}:${keyTail(c)}`, ttlMs, () => capFetch<MarketResp>(c, `/api/v1/markets/${encodeURIComponent(epic)}`));
  const s = j.snapshot;
  if (!s || s.bid == null) throw new Error('Capital.com: sin precio para ' + epic);
  const price = s.offer != null ? (s.bid + s.offer) / 2 : s.bid;
  return {
    price,
    prevClose: typeof s.netChange === 'number' ? price - s.netChange : null,
    marketOpen: s.marketStatus === 'TRADEABLE',
  };
}
