/**
 * Arquitectura de datos de mercado con adaptadores intercambiables.
 *
 *  - BinanceAdapter (CRYPTO): REST /api/v3/klines (1000 velas) + WebSocket
 *    público kline/miniTicker directamente desde el navegador (Binance permite CORS).
 *  - MarketProxyAdapter (FOREX & METALES): pasa por /api/market (Next.js), que usa
 *    Twelve Data si hay API key y Yahoo Finance si no, evitando CORS y sin exponer
 *    la clave a terceros. Precio en vivo por sondeo compartido + simulador ligero
 *    de ticks sobre el precio real en modo Yahoo.
 *  - SyntheticAdapter: motor OHLCV realista, último respaldo si todo falla.
 *
 * `resolveAdapter()` decide qué adaptador usar para un símbolo.
 */
import type { Candle, ProviderId, SymbolInfo, TickerData, Timeframe } from '@/types';
import { alignTime, nowSec, pickBase, prevBar, tfFactor, tfSeconds } from '@/utils/timeframes';
import { aggregateCandles } from '@/utils/candles';
import { mergeWithVault } from './candleVault';
import { toOandaSymbol, toTwelveDataSymbol, toYahooSymbol } from '@/config/symbols';

/** Fuente real de los datos (para el indicador de conexión) */
export type FeedKind = 'binance' | 'twelvedata' | 'oanda' | 'yahoo' | 'spot' | 'synthetic';

export const FEED_LABEL: Record<FeedKind, string> = {
  binance: 'Binance',
  twelvedata: 'Twelve Data',
  oanda: 'OANDA',
  yahoo: 'Yahoo Feed',
  spot: 'Spot (Swissquote)',
  synthetic: 'Sintético',
};

export type LiveUpdate =
  | { kind: 'candle'; candle: Candle }
  /** sim: tick animado del modo gratuito (no es un precio real: no puede crear máximos/mínimos ni velas) */
  | { kind: 'tick'; time: number; price: number; volume: number; sim?: boolean }
  | { kind: 'status'; feed: FeedKind; marketOpen: boolean; warning?: string };

export interface HistoryResult {
  candles: Candle[];
  feed: FeedKind;
  warning?: string;
}

export interface FeedConfig {
  twelveDataApiKey: string;
  oandaToken?: string;
  oandaEnv?: 'practice' | 'live';
  marketPollMs: number;
  watchlistViaYahoo: boolean;
  /** Oro y plata sin clave: perpetuos de Binance Futures (por defecto) o Yahoo + Swissquote */
  goldSource?: 'binance-spot' | 'binance-raw' | 'free';
}

export interface MarketDataAdapter {
  readonly id: ProviderId;
  readonly label: string;
  /** deep: todo el historial que admita el proveedor (hasta `limit`, p. ej. 20 000 velas) */
  fetchHistory(sym: SymbolInfo, tf: Timeframe, limit?: number, signal?: AbortSignal, deep?: boolean): Promise<HistoryResult>;
  subscribeLive(sym: SymbolInfo, tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void;
  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void;
}

/** Aplica una actualización en vivo a la serie de velas (devuelve un array nuevo) */
export function applyLiveUpdate(candles: Candle[], u: LiveUpdate, tf: Timeframe): Candle[] {
  if (u.kind === 'status') return candles;
  if (candles.length === 0) {
    if (u.kind === 'candle') return [u.candle];
    return [];
  }
  const last = candles[candles.length - 1];
  if (u.kind === 'candle') {
    if (u.candle.time === last.time) return [...candles.slice(0, -1), u.candle];
    if (u.candle.time > last.time) return [...candles, u.candle];
    return candles;
  }
  const t = alignTime(u.time, tf);
  if (u.sim) {
    // solo mueve el cierre dentro del rango real ya visto; nunca abre vela ni marca máximos/mínimos falsos
    if (t !== last.time) return candles;
    const px = Math.min(last.high, Math.max(last.low, u.price));
    return [...candles.slice(0, -1), { ...last, close: px }];
  }
  if (t === last.time) {
    const upd: Candle = {
      ...last,
      high: Math.max(last.high, u.price),
      low: Math.min(last.low, u.price),
      close: u.price,
      volume: last.volume + u.volume,
    };
    return [...candles.slice(0, -1), upd];
  }
  if (t > last.time) {
    return [...candles, { time: t, open: last.close, high: Math.max(last.close, u.price), low: Math.min(last.close, u.price), close: u.price, volume: u.volume }];
  }
  return candles;
}

// ─── Utilidades ─────────────────────────────────────────────────────
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** WebSocket compartido con contador de referencias y reconexión con backoff */
class SharedSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<(data: unknown) => void>();
  private retry = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closedByUser = false;

  constructor(private url: string, private onEmpty: () => void) {}

  add(fn: (data: unknown) => void): () => void {
    this.listeners.add(fn);
    if (!this.ws) this.connect();
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.listeners.delete(fn);
      if (this.listeners.size === 0) this.close();
    };
  }

  private connect() {
    this.closedByUser = false;
    try {
      const ws = new WebSocket(this.url);
      this.ws = ws;
      ws.onopen = () => {
        this.retry = 0;
      };
      ws.onmessage = (ev) => {
        try {
          const data: unknown = JSON.parse(ev.data as string);
          this.listeners.forEach((l) => l(data));
        } catch {
          /* mensaje no JSON */
        }
      };
      ws.onclose = () => {
        this.ws = null;
        if (this.closedByUser || this.listeners.size === 0) return;
        const delay = Math.min(30000, 1000 * 2 ** this.retry++);
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      };
      ws.onerror = () => ws.close();
    } catch {
      /* URL inválida o WebSocket no disponible */
    }
  }

  private close() {
    this.closedByUser = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
    this.onEmpty();
  }
}

const sockets = new Map<string, SharedSocket>();
function subscribeSocket(url: string, fn: (data: unknown) => void): () => void {
  let s = sockets.get(url);
  if (!s) {
    s = new SharedSocket(url, () => sockets.delete(url));
    sockets.set(url, s);
  }
  return s.add(fn);
}

// ─── Binance ────────────────────────────────────────────────────────
const BINANCE_REST = 'https://api.binance.com/api/v3';
const BINANCE_WS = 'wss://stream.binance.com:9443/ws';
/** Intervalos nativos de Binance; el resto (2m, 7m, 45m, 5h, 2D, 2W, 3M…) se agrega desde la base compatible */
const BINANCE_NATIVE: Timeframe[] = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1D', '3D', '1W', '1M'];
const binanceInterval = (tf: Timeframe) => (tf.endsWith('D') || tf.endsWith('W') ? tf.toLowerCase() : tf);
/** Páginas de 1000 velas como máximo por temporalidad agregada */
const BINANCE_MAX_PAGES = 6;

type KlineRow = [number, string, string, string, string, string];
const rowToCandle = (r: KlineRow): Candle => ({
  time: Math.floor(r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5],
});

/** Binance Futures (USDⓈ-M): perpetuos de oro y plata XAUUSDT / XAGUSDT, datos públicos sin cuenta, 24/7 */
const BINANCE_F_REST = 'https://fapi.binance.com/fapi/v1';
const BINANCE_F_WS = 'wss://fstream.binance.com/ws';

async function binanceKlines(symbol: string, interval: string, limit: number, signal?: AbortSignal, endTime?: number, startTime?: number, rest = BINANCE_REST): Promise<Candle[]> {
  const extra = `${endTime ? `&endTime=${endTime}` : ''}${startTime ? `&startTime=${startTime}` : ''}`;
  const res = await fetch(`${rest}/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${limit}${extra}`, { signal });
  if (!res.ok) throw new Error(`Binance respondió ${res.status}`);
  return ((await res.json()) as KlineRow[]).map(rowToCandle);
}

const mergeInto = (agg: Candle | null, c: Candle, time: number): Candle =>
  agg
    ? { time, open: agg.open, high: Math.max(agg.high, c.high), low: Math.min(agg.low, c.low), close: c.close, volume: agg.volume + c.volume }
    : { ...c, time };

class BinanceAdapter implements MarketDataAdapter {
  readonly id = 'binance' as const;
  readonly label: string = 'Binance';
  constructor(protected rest = BINANCE_REST, protected ws = BINANCE_WS) {}
  /** símbolo de Binance para este símbolo de Atalaya */
  protected bsym(sym: SymbolInfo) { return (sym.providerSymbol ?? sym.symbol).toUpperCase(); }

  async fetchHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000, signal?: AbortSignal, deep = false): Promise<HistoryResult> {
    const s = this.bsym(sym);
    const base = pickBase(tf, BINANCE_NATIVE);
    if (base === tf && limit <= 1000) return { candles: await binanceKlines(s, binanceInterval(tf), limit, signal, undefined, undefined, this.rest), feed: 'binance' };
    // Temporalidad personalizada o más de 1000 velas: paginamos la base hacia atrás y agregamos
    const need = Math.min(limit * tfFactor(tf, base) + tfFactor(tf, base), (deep ? 25 : BINANCE_MAX_PAGES) * 1000);
    let rows: Candle[] = [];
    let end: number | undefined;
    while (rows.length < need) {
      const page = await binanceKlines(s, binanceInterval(base), Math.min(1000, need - rows.length), signal, end, undefined, this.rest);
      if (page.length === 0) break;
      rows = [...page, ...rows];
      end = page[0].time * 1000 - 1;
      if (page.length < 1000) break;
    }
    return { candles: aggregateCandles(rows, tf).slice(-limit), feed: 'binance' };
  }

  subscribeLive(sym: SymbolInfo, tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void {
    const s = this.bsym(sym).toLowerCase();
    onUpdate({ kind: 'status', feed: 'binance', marketOpen: true });
    const base = pickBase(tf, BINANCE_NATIVE);
    const native = base === tf;
    // Para temporalidades agregadas: velas base ya cerradas del bloque actual + vela base en curso
    let bucket = 0;
    let closed: Candle | null = null;
    let cur: Candle | null = null;
    let seeded = native;
    const queue: Candle[] = [];

    const handleBase = (c: Candle) => {
      const t = alignTime(c.time, tf);
      if (t !== bucket) {
        bucket = t;
        closed = null;
        cur = null;
      }
      if (cur && c.time > cur.time) closed = mergeInto(closed, cur, t);
      if (!cur || c.time >= cur.time) cur = c;
      onUpdate({ kind: 'candle', candle: mergeInto(closed, cur, t) });
    };

    if (!native) {
      // sembramos con las velas base del bloque en curso (las anteriores a la suscripción)
      const start = alignTime(nowSec(), tf);
      binanceKlines(s.toUpperCase(), binanceInterval(base), 1000, undefined, undefined, start * 1000, this.rest)
        .then((rows) => rows.forEach(handleBase))
        .catch(() => {})
        .finally(() => {
          seeded = true;
          queue.splice(0).forEach(handleBase);
        });
    }

    return subscribeSocket(`${this.ws}/${s}@kline_${binanceInterval(base)}`, (data) => {
      const k = (data as { k?: { t: number; o: string; h: string; l: string; c: string; v: string } }).k;
      if (!k) return;
      const candle = { time: Math.floor(k.t / 1000), open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v };
      if (native) onUpdate({ kind: 'candle', candle });
      else if (!seeded) queue.push(candle);
      else handleBase(candle);
    });
  }

  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void {
    const s = this.bsym(sym);
    let alive = true;
    let fallback: (() => void) | null = null;
    fetch(`${this.rest}/ticker/24hr?symbol=${encodeURIComponent(s)}`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d: { lastPrice: string; priceChangePercent: string }) => {
        if (alive) onTicker({ symbol: sym.symbol, price: +d.lastPrice, changePct: +d.priceChangePercent });
      })
      .catch(() => {
        // Binance no accesible: usamos el generador para no dejar la fila vacía
        if (alive) {
          unsub();
          fallback = syntheticAdapter.subscribeTicker(sym, onTicker);
        }
      });
    const unsub = subscribeSocket(`${this.ws}/${s.toLowerCase()}@miniTicker`, (data) => {
      const d = data as { c?: string; o?: string };
      if (!d.c || !d.o) return;
      const c = +d.c;
      const o = +d.o;
      onTicker({ symbol: sym.symbol, price: c, changePct: o ? ((c - o) / o) * 100 : 0 });
    });
    return () => {
      alive = false;
      unsub();
      fallback?.();
    };
  }
}

/**
 * Oro y plata sin cuenta ni clave: perpetuos XAUUSDT / XAGUSDT de Binance Futures (velas reales en
 * tiempo real, iguales en cada carga). Siguen al precio spot con unos dólares de diferencia y cotizan
 * también el fin de semana. Si Binance no responde (red, país…), se vuelve a la fuente gratuita de
 * siempre (Yahoo + Swissquote) para ese símbolo.
 */
const OFFSET_KEY = 'atalaya:goldSpotOffset';
/** Desfase fijado (spot − perpetuo) por símbolo: solo se cambia si se aleja más de 1 $ (o 0,03 %) */
function pinnedOffset(symbol: string): number {
  try { const v = (JSON.parse(localStorage.getItem(OFFSET_KEY) ?? '{}') ?? {})[symbol]; return typeof v === 'number' && Number.isFinite(v) ? v : 0; } catch { return 0; }
}
function storeOffset(symbol: string, measured: number, price: number) {
  if (typeof localStorage === 'undefined') return;
  let all: Record<string, number> = {};
  try { all = JSON.parse(localStorage.getItem(OFFSET_KEY) ?? '{}') ?? {}; } catch { /* nada guardado */ }
  const cur = all[symbol];
  if (typeof cur === 'number' && Math.abs(cur - measured) <= Math.max(1, Math.abs(price) * 0.0003)) return;
  all[symbol] = Math.round(measured * 100) / 100;
  try { localStorage.setItem(OFFSET_KEY, JSON.stringify(all)); } catch { /* almacenamiento lleno */ }
}
const shiftCandle = (c: Candle, d: number): Candle => (d ? { ...c, open: c.open + d, high: c.high + d, low: c.low + d, close: c.close + d } : c);

class BinanceGoldAdapter extends BinanceAdapter {
  readonly label: string = 'Binance (perpetuo)';
  private failedUntil = new Map<string, number>();
  private measuredAt = new Map<string, number>();
  constructor(private fallback: () => MarketDataAdapter, private toSpot = true) { super(BINANCE_F_REST, BINANCE_F_WS); }

  /**
   * Ajuste a precio spot: el perpetuo va 1-3 $ separado del oro spot de los brókers (y de TradingView).
   * Se mide spot (Swissquote) − perpetuo con el mercado abierto y se suma a todas las velas, como un
   * desplazamiento fijo: la forma de las velas no cambia y los SL/TP quedan a la altura del spot.
   */
  private async offset(sym: SymbolInfo): Promise<number> {
    if (!this.toSpot || !sym.spot) return 0;
    const last = this.measuredAt.get(sym.symbol) ?? 0;
    if (Date.now() - last > 30 * 60_000) {
      this.measuredAt.set(sym.symbol, Date.now());
      try {
        const ctl = new AbortController();
        const to = setTimeout(() => ctl.abort(), 4000);
        const q = `symbol=${encodeURIComponent(sym.symbol)}&yf=${encodeURIComponent(toYahooSymbol(sym))}&sq=${encodeURIComponent(sym.spot.swissquote)}&ga=${encodeURIComponent(sym.spot.goldApi)}`;
        const [sp, bn] = await Promise.all([
          fetch(`/api/market?action=price&${q}`, { cache: 'no-store', signal: ctl.signal }).then((r) => r.json() as Promise<{ provider?: string; price?: number; marketOpen?: boolean }>),
          fetch(`${this.rest}/ticker/price?symbol=${this.bsym(sym)}`, { signal: ctl.signal }).then((r) => r.json() as Promise<{ price?: string }>),
        ]);
        clearTimeout(to);
        const b = Number(bn.price);
        // solo con el spot abierto (el fin de semana el spot está parado y el perpetuo no)
        if (sp.provider === 'spot' && sp.marketOpen && typeof sp.price === 'number' && b > 0) storeOffset(sym.symbol, sp.price - b, b);
      } catch { /* sin medida: se usa la guardada */ }
    }
    return pinnedOffset(sym.symbol);
  }
  protected bsym(sym: SymbolInfo) { return sym.symbol.replace(/USD$/, 'USDT').toUpperCase(); }
  private down(sym: SymbolInfo) { return (this.failedUntil.get(sym.symbol) ?? 0) > Date.now(); }

  async fetchHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000, signal?: AbortSignal, deep = false): Promise<HistoryResult> {
    if (!this.down(sym)) {
      try {
        const [h, d] = await Promise.all([super.fetchHistory(sym, tf, limit, signal, deep), this.offset(sym)]);
        if (h.candles.length > 0) return d ? { ...h, candles: h.candles.map((c) => shiftCandle(c, d)) } : h;
        throw new Error('sin velas');
      } catch (e) {
        if (signal?.aborted) throw e;
        this.failedUntil.set(sym.symbol, Date.now() + 10 * 60_000);
      }
    }
    const h = await this.fallback().fetchHistory(sym, tf, limit, signal, deep);
    return { ...h, warning: h.warning ?? 'Binance no responde: oro con la fuente gratuita de respaldo (Yahoo + Swissquote).' };
  }

  subscribeLive(sym: SymbolInfo, tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void {
    if (this.down(sym)) return this.fallback().subscribeLive(sym, tf, onUpdate);
    const d = this.toSpot ? pinnedOffset(sym.symbol) : 0;
    return super.subscribeLive(sym, tf, (u) => onUpdate(u.kind === 'candle' && d ? { ...u, candle: shiftCandle(u.candle, d) } : u));
  }

  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void {
    // si Binance no responde, la fila de la lista usa la fuente gratuita real (no datos de ejemplo)
    let alive = true;
    let inner: (() => void) | null = null;
    fetch(`${this.rest}/ticker/price?symbol=${this.bsym(sym)}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return true; })
      .catch(() => false)
      .then((ok) => {
        if (!alive) return;
        const d = this.toSpot ? pinnedOffset(sym.symbol) : 0;
        inner = ok ? super.subscribeTicker(sym, (t) => onTicker(d ? { ...t, price: t.price + d } : t)) : this.fallback().subscribeTicker(sym, onTicker);
      });
    return () => { alive = false; inner?.(); };
  }
}

// ─── Motor sintético ────────────────────────────────────────────────
const FALLBACK_BASES: Record<string, number> = {
  BTCUSDT: 95000, ETHUSDT: 3500, SOLUSDT: 190, XAUUSD: 2650, EURUSD: 1.085, NAS100: 21000,
};

interface LiveSim {
  price: number;
  open24h: number;
  listeners: Set<(price: number, volume: number) => void>;
  timer: ReturnType<typeof setInterval> | null;
  rand: () => number;
  vol: number; // volatilidad por segundo
}

const sims = new Map<string, LiveSim>();

function getSim(sym: SymbolInfo): LiveSim {
  let sim = sims.get(sym.symbol);
  if (sim) return sim;
  const seed = hashString(sym.symbol);
  const rand = mulberry32(seed ^ Math.floor(Date.now() / 3_600_000));
  const base = sym.basePrice ?? FALLBACK_BASES[sym.symbol] ?? 100;
  const daily = sym.dailyVol ?? 0.02;
  const price = base * (1 + (mulberry32(seed)() - 0.5) * 0.04);
  const open24h = price * Math.exp(gaussian(rand) * daily);
  sim = { price, open24h, listeners: new Set(), timer: null, rand, vol: daily / Math.sqrt(86400) };
  sims.set(sym.symbol, sim);
  return sim;
}

function subscribeSim(sym: SymbolInfo, fn: (price: number, volume: number) => void): () => void {
  const sim = getSim(sym);
  sim.listeners.add(fn);
  if (!sim.timer) {
    sim.timer = setInterval(() => {
      // tick con colas gruesas ocasionales
      const shock = sim.rand() < 0.02 ? 3 : 1;
      const step = gaussian(sim.rand) * sim.vol * Math.sqrt(1.0) * 1.6 * shock;
      sim.price = sim.price * Math.exp(step);
      const vol = Math.abs(gaussian(sim.rand)) * 10 * shock;
      sim.listeners.forEach((l) => l(sim.price, vol));
    }, 1000);
  }
  return () => {
    sim.listeners.delete(fn);
    if (sim.listeners.size === 0 && sim.timer) {
      clearInterval(sim.timer);
      sim.timer = null;
    }
  };
}

export function generateSyntheticHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000, anchorPrice?: number): Candle[] {
  const sim = getSim(sym);
  const tfSec = tfSeconds(tf);
  const rand = mulberry32(hashString(sym.symbol + tf));
  const daily = sym.dailyVol ?? 0.02;
  const sigma = daily * Math.sqrt(tfSec / 86400);
  const lastTime = alignTime(nowSec(), tf);
  const out: Candle[] = new Array(limit);
  // tiempos hacia atrás respetando la alineación (meses de calendario, intradía anclado al día…)
  const times: number[] = new Array(limit);
  times[limit - 1] = lastTime;
  for (let i = limit - 2; i >= 0; i--) times[i] = prevBar(times[i + 1], tf);
  let close = anchorPrice ?? sim.price;
  let regime = 1; // multiplicador de volatilidad (clustering)
  let trend = 0;
  const baseVol = 1000 * (sym.category === 'forex' ? 50 : 1);
  for (let i = limit - 1; i >= 0; i--) {
    const t = times[i];
    regime = Math.min(3, Math.max(0.4, regime * Math.exp(gaussian(rand) * 0.12) * 0.98 + 0.02));
    if (rand() < 0.03) trend = gaussian(rand) * sigma * 0.25;
    const hour = new Date(t * 1000).getUTCHours();
    const season = tfSec < 86400 ? (hour >= 13 && hour <= 20 ? 1.35 : hour < 6 ? 0.7 : 1) : 1;
    const ret = gaussian(rand) * sigma * regime * season + trend;
    const open = close / Math.exp(ret);
    const wick = sigma * regime * season * 0.6;
    const high = Math.max(open, close) * Math.exp(Math.abs(gaussian(rand)) * wick);
    const low = Math.min(open, close) / Math.exp(Math.abs(gaussian(rand)) * wick);
    const volume = baseVol * regime * season * (0.5 + rand()) * (1 + Math.abs(ret) / (sigma || 1));
    out[i] = { time: t, open, high, low, close, volume };
    close = open;
  }
  // La vela actual se construye con los ticks: empieza "recién abierta"
  const last = out[limit - 1];
  const p = anchorPrice ?? sim.price;
  out[limit - 1] = { ...last, close: p, high: Math.max(last.open, p, last.high), low: Math.min(last.open, p, last.low) };
  return out;
}

class SyntheticAdapter implements MarketDataAdapter {
  readonly id = 'synthetic' as const;
  readonly label = 'Generador realista';

  async fetchHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000): Promise<HistoryResult> {
    return { candles: generateSyntheticHistory(sym, tf, limit), feed: 'synthetic' };
  }

  subscribeLive(sym: SymbolInfo, _tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void {
    onUpdate({ kind: 'status', feed: 'synthetic', marketOpen: true });
    return subscribeSim(sym, (price, volume) => onUpdate({ kind: 'tick', time: nowSec(), price, volume }));
  }

  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void {
    const sim = getSim(sym);
    const emit = (price: number) =>
      onTicker({ symbol: sym.symbol, price, changePct: ((price - sim.open24h) / sim.open24h) * 100, synthetic: true });
    emit(sim.price);
    return subscribeSim(sym, (price) => emit(price));
  }
}

// ─── Forex / Metales vía /api/market ────────────────────────────────
interface PriceMsg {
  provider: 'twelvedata' | 'yahoo' | 'spot' | 'oanda';
  price: number;
  prevClose: number | null;
  marketOpen: boolean;
  warning?: string;
}

type PriceListener = (m: PriceMsg) => void;

/**
 * Sondeo compartido por símbolo y modo: el gráfico y la watchlist reutilizan la
 * misma petición. El intervalo es el mínimo pedido por los suscriptores, y el
 * servidor además cachea las respuestas para no gastar créditos de Twelve Data.
 */
/** Cabeceras con las claves del usuario (solo viajan a su propio servidor /api/market) */
export function feedHeaders(cfg: FeedConfig, withTd = true): Record<string, string> | undefined {
  const h: Record<string, string> = {};
  const k = cfg.twelveDataApiKey.trim();
  if (k && withTd) h['x-twelvedata-key'] = k;
  const t = cfg.oandaToken?.trim();
  if (t) { h['x-oanda-token'] = t; h['x-oanda-env'] = cfg.oandaEnv === 'live' ? 'live' : 'practice'; }
  return Object.keys(h).length ? h : undefined;
}

class PricePoller {
  private listeners = new Map<PriceListener, number>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private last: PriceMsg | null = null;
  private failures = 0;

  constructor(private url: string, private headers: Record<string, string> | undefined, private onEmpty: () => void) {}

  add(fn: PriceListener, intervalMs: number): () => void {
    this.listeners.set(fn, intervalMs);
    if (this.last) fn(this.last);
    if (!this.timer) this.poll();
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.listeners.delete(fn);
      if (this.listeners.size === 0) {
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
        this.onEmpty();
      }
    };
  }

  private interval() {
    return Math.min(...this.listeners.values());
  }

  private poll = async () => {
    this.timer = null;
    try {
      const res = await fetch(`${this.url}&poll=${this.interval()}`, {
        headers: this.headers,
        cache: 'no-store',
      });
      const json = (await res.json()) as PriceMsg & { error?: string };
      if (!res.ok || json.error) throw new Error(json.error ?? String(res.status));
      this.failures = 0;
      this.last = json;
      this.listeners.forEach((_, l) => l(json));
    } catch {
      this.failures++;
    }
    if (this.listeners.size > 0) {
      // backoff suave si el servidor/proveedor falla
      const wait = this.interval() * Math.min(6, 1 + this.failures);
      this.timer = setTimeout(this.poll, wait);
    }
  };
}

const pollers = new Map<string, PricePoller>();

/**
 * Sin API key, el historial del oro/plata son futuros de Yahoo + la base spot − futuro de ese momento.
 * Esa base baila unos dólares entre cargas, así que cada recarga movía todas las velas (y con ellas
 * los TP/SL que tocaban las operaciones de los indicadores). Se fija la base por símbolo y solo se
 * actualiza si se aleja más de un 0,1 % (p. ej. al cambiar de contrato de futuros).
 */
const BASIS_KEY = 'atalaya:spotBasis';
function pinBasis(symbol: string, candles: Candle[], basis: number): Candle[] {
  if (typeof localStorage === 'undefined' || !candles.length) return candles;
  let pins: Record<string, number> = {};
  try { pins = JSON.parse(localStorage.getItem(BASIS_KEY) ?? '{}') ?? {}; } catch { /* nada guardado */ }
  const last = candles[candles.length - 1].close;
  const pin = pins[symbol];
  if (typeof pin !== 'number' || !Number.isFinite(pin) || Math.abs(pin - basis) > Math.abs(last) * 0.001) {
    pins[symbol] = basis;
    try { localStorage.setItem(BASIS_KEY, JSON.stringify(pins)); } catch { /* almacenamiento lleno */ }
    return candles;
  }
  const d = pin - basis;
  if (d === 0) return candles;
  return candles.map((c) => ({ ...c, open: c.open + d, high: c.high + d, low: c.low + d, close: c.close + d }));
}

class MarketProxyAdapter implements MarketDataAdapter {
  readonly id = 'market' as const;
  readonly label = 'Twelve Data / Yahoo';
  constructor(private cfg: FeedConfig) {}

  private params(sym: SymbolInfo) {
    const spot = sym.spot ? `&sq=${encodeURIComponent(sym.spot.swissquote)}&ga=${encodeURIComponent(sym.spot.goldApi)}` : '';
    return `symbol=${encodeURIComponent(sym.symbol)}&td=${encodeURIComponent(toTwelveDataSymbol(sym))}&yf=${encodeURIComponent(toYahooSymbol(sym))}&oa=${encodeURIComponent(toOandaSymbol(sym))}${spot}`;
  }

  private headers(): Record<string, string> | undefined {
    return feedHeaders(this.cfg);
  }

  async fetchHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000, signal?: AbortSignal, deep = false): Promise<HistoryResult> {
    const res = await fetch(`/api/market?action=history&${this.params(sym)}&tf=${tf}&limit=${limit}${deep ? '&deep=1' : ''}`, {
      headers: this.headers(),
      signal,
      cache: 'no-store',
    });
    const json = (await res.json()) as { provider?: 'twelvedata' | 'yahoo' | 'spot' | 'oanda'; candles?: Candle[]; warning?: string; error?: string; basis?: number };
    if (!res.ok || json.error || !json.candles?.length) throw new Error(json.error ?? `/api/market respondió ${res.status}`);
    const pinned = json.provider === 'spot' && typeof json.basis === 'number' ? pinBasis(sym.symbol, json.candles, json.basis) : json.candles;
    // las velas cerradas ya vistas en este dispositivo no cambian al recargar
    const candles = await mergeWithVault(sym.symbol, tf, pinned);
    return { candles, feed: json.provider ?? 'yahoo', warning: json.warning };
  }

  private subscribePrice(sym: SymbolInfo, preferYahoo: boolean, intervalMs: number, fn: PriceListener) {
    const key = `${this.cfg.twelveDataApiKey.trim().slice(-6)}|${(this.cfg.oandaToken ?? '').trim().slice(-6)}|${this.cfg.oandaEnv ?? ''}`;
    const mode = preferYahoo ? 'yahoo' : 'auto';
    const id = `${sym.symbol}|${mode}|${key.slice(-6)}`;
    let p = pollers.get(id);
    if (!p) {
      const url = `/api/market?action=price&${this.params(sym)}${preferYahoo ? '&prefer=yahoo' : ''}`;
      p = new PricePoller(url, feedHeaders(this.cfg, !preferYahoo), () => pollers.delete(id));
      pollers.set(id, p);
    }
    return p.add(fn, intervalMs);
  }

  subscribeLive(sym: SymbolInfo, _tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void {
    let real: number | null = null;
    let shown: number | null = null;
    let simulate = false;
    const rand = mulberry32(hashString(sym.symbol) ^ Date.now());
    const sigma = (sym.dailyVol ?? 0.01) / Math.sqrt(86400) * 1.2;

    // sin proveedor de pago el precio del gráfico se consulta cada 3 s (el resto, como en ajustes)
    const free = !this.cfg.twelveDataApiKey.trim() && !this.cfg.oandaToken?.trim();
    const unsub = this.subscribePrice(sym, false, free ? Math.min(this.cfg.marketPollMs, 3_000) : this.cfg.marketPollMs, (m) => {
      onUpdate({ kind: 'status', feed: m.provider, marketOpen: m.marketOpen, warning: m.warning });
      real = m.price;
      // Modo gratuito (Yahoo / spot): animamos ticks ligeros sobre el último precio real
      simulate = m.provider !== 'twelvedata' && m.provider !== 'oanda' && m.marketOpen;
      shown = m.price;
      onUpdate({ kind: 'tick', time: nowSec(), price: m.price, volume: 0 });
    });

    // Simulador ligero: 1 tick/s que oscila alrededor del último precio real y converge a él
    const sim = setInterval(() => {
      if (!simulate || real === null || shown === null) return;
      let next = shown + (real - shown) * 0.25 + gaussian(rand) * sigma * real;
      const band = real * 0.0004;
      next = Math.min(real + band, Math.max(real - band, next));
      shown = next;
      onUpdate({ kind: 'tick', time: nowSec(), price: next, volume: 0, sim: true });
    }, 1000);

    return () => {
      clearInterval(sim);
      unsub();
    };
  }

  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void {
    const preferYahoo = this.cfg.watchlistViaYahoo || !this.cfg.twelveDataApiKey.trim();
    const oanda = !!this.cfg.oandaToken?.trim();
    const interval = oanda ? Math.max(this.cfg.marketPollMs, 5_000) : preferYahoo ? Math.max(this.cfg.marketPollMs, 10_000) : Math.max(this.cfg.marketPollMs, 60_000);
    return this.subscribePrice(sym, preferYahoo, interval, (m) => {
      onTicker({
        symbol: sym.symbol,
        price: m.price,
        changePct: m.prevClose ? ((m.price - m.prevClose) / m.prevClose) * 100 : 0,
      });
    });
  }
}

// ─── Resolución de adaptadores ──────────────────────────────────────
const binance = new BinanceAdapter();
export const syntheticAdapter = new SyntheticAdapter();
const proxyCache = new Map<string, MarketProxyAdapter>();

const goldCache = new Map<string, BinanceGoldAdapter>();

/** Oro/plata por Binance Futures: si está elegido y no hay OANDA ni Twelve Data (que mandan) */
export const usesBinanceGold = (sym: SymbolInfo, cfg: FeedConfig) =>
  (sym.symbol === 'XAUUSD' || sym.symbol === 'XAGUSD') && (cfg.goldSource ?? 'binance-spot') !== 'free' && !cfg.oandaToken?.trim() && !cfg.twelveDataApiKey.trim();

function proxyFor(cfg: FeedConfig) {
  const k = `${cfg.twelveDataApiKey.trim()}|${cfg.oandaToken?.trim() ?? ''}|${cfg.oandaEnv ?? ''}|${cfg.marketPollMs}|${cfg.watchlistViaYahoo}`;
  let a = proxyCache.get(k);
  if (!a) {
    a = new MarketProxyAdapter(cfg);
    proxyCache.set(k, a);
  }
  return a;
}

export function resolveAdapter(sym: SymbolInfo, cfg: FeedConfig): MarketDataAdapter {
  if (sym.provider === 'binance') return binance;
  if (sym.provider === 'market') {
    if (usesBinanceGold(sym, cfg)) {
      const toSpot = cfg.goldSource !== 'binance-raw';
      const k = `${cfg.marketPollMs}|${cfg.watchlistViaYahoo}|${toSpot}`;
      let g = goldCache.get(k);
      if (!g) {
        g = new BinanceGoldAdapter(() => proxyFor(cfg), toSpot);
        goldCache.set(k, g);
      }
      return g;
    }
    return proxyFor(cfg);
  }
  return syntheticAdapter;
}
