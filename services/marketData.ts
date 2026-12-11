/**
 * Arquitectura de datos de mercado con adaptadores intercambiables.
 *
 *  - BinanceAdapter:   REST (1000 velas) + WebSocket kline/miniTicker en vivo.
 *  - TwelveDataAdapter: REST time_series + sondeo de /price (requiere API key).
 *  - SyntheticAdapter: motor OHLCV realista (random walk con régimen de
 *    volatilidad, estacionalidad intradía y precio vivo compartido).
 *
 * `resolveAdapter()` decide qué adaptador usar para un símbolo.
 */
import type { Candle, ProviderId, SymbolInfo, TickerData, Timeframe } from '@/types';
import { TF_SECONDS, alignTime, nowSec } from '@/utils/timeframes';

export type LiveUpdate =
  | { kind: 'candle'; candle: Candle }
  | { kind: 'tick'; time: number; price: number; volume: number };

export interface MarketDataAdapter {
  readonly id: ProviderId;
  readonly label: string;
  fetchHistory(sym: SymbolInfo, tf: Timeframe, limit?: number, signal?: AbortSignal): Promise<Candle[]>;
  subscribeLive(sym: SymbolInfo, tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void;
  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void;
}

/** Aplica una actualización en vivo a la serie de velas (devuelve un array nuevo) */
export function applyLiveUpdate(candles: Candle[], u: LiveUpdate, tf: Timeframe): Candle[] {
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
const binanceInterval = (tf: Timeframe) => (tf === '1D' ? '1d' : tf === '1W' ? '1w' : tf);

class BinanceAdapter implements MarketDataAdapter {
  readonly id = 'binance' as const;
  readonly label = 'Binance';

  async fetchHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000, signal?: AbortSignal): Promise<Candle[]> {
    const s = (sym.providerSymbol ?? sym.symbol).toUpperCase();
    const res = await fetch(`${BINANCE_REST}/klines?symbol=${encodeURIComponent(s)}&interval=${binanceInterval(tf)}&limit=${limit}`, { signal });
    if (!res.ok) throw new Error(`Binance respondió ${res.status}`);
    const rows = (await res.json()) as [number, string, string, string, string, string][];
    return rows.map((r) => ({
      time: Math.floor(r[0] / 1000),
      open: +r[1],
      high: +r[2],
      low: +r[3],
      close: +r[4],
      volume: +r[5],
    }));
  }

  subscribeLive(sym: SymbolInfo, tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void {
    const s = (sym.providerSymbol ?? sym.symbol).toLowerCase();
    return subscribeSocket(`${BINANCE_WS}/${s}@kline_${binanceInterval(tf)}`, (data) => {
      const k = (data as { k?: { t: number; o: string; h: string; l: string; c: string; v: string } }).k;
      if (!k) return;
      onUpdate({
        kind: 'candle',
        candle: { time: Math.floor(k.t / 1000), open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v },
      });
    });
  }

  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void {
    const s = (sym.providerSymbol ?? sym.symbol).toUpperCase();
    let alive = true;
    let fallback: (() => void) | null = null;
    fetch(`${BINANCE_REST}/ticker/24hr?symbol=${encodeURIComponent(s)}`)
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
    const unsub = subscribeSocket(`${BINANCE_WS}/${s.toLowerCase()}@miniTicker`, (data) => {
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
  const tfSec = TF_SECONDS[tf];
  const rand = mulberry32(hashString(sym.symbol + tf));
  const daily = sym.dailyVol ?? 0.02;
  const sigma = daily * Math.sqrt(tfSec / 86400);
  const lastTime = alignTime(nowSec(), tf);
  const out: Candle[] = new Array(limit);
  let close = anchorPrice ?? sim.price;
  let regime = 1; // multiplicador de volatilidad (clustering)
  let trend = 0;
  const baseVol = 1000 * (sym.category === 'forex' ? 50 : 1);
  for (let i = limit - 1; i >= 0; i--) {
    const t = lastTime - (limit - 1 - i) * tfSec;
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

  async fetchHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000): Promise<Candle[]> {
    return generateSyntheticHistory(sym, tf, limit);
  }

  subscribeLive(sym: SymbolInfo, _tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void {
    return subscribeSim(sym, (price, volume) => onUpdate({ kind: 'tick', time: nowSec(), price, volume }));
  }

  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void {
    const sim = getSim(sym);
    const emit = (price: number) =>
      onTicker({ symbol: sym.symbol, price, changePct: ((price - sim.open24h) / sim.open24h) * 100 });
    emit(sim.price);
    return subscribeSim(sym, (price) => emit(price));
  }
}

// ─── Twelve Data ────────────────────────────────────────────────────
const TD_REST = 'https://api.twelvedata.com';

/** Intervalo nativo de Twelve Data y factor de agregación */
const TD_INTERVAL: Record<Timeframe, [string, Timeframe]> = {
  '1m': ['1min', '1m'], '3m': ['1min', '1m'], '5m': ['5min', '5m'], '15m': ['15min', '15m'],
  '30m': ['30min', '30m'], '1h': ['1h', '1h'], '2h': ['2h', '2h'], '4h': ['4h', '4h'],
  '6h': ['1h', '1h'], '12h': ['4h', '4h'], '1D': ['1day', '1D'], '1W': ['1week', '1W'],
};

export function aggregateCandles(candles: Candle[], tf: Timeframe): Candle[] {
  const out: Candle[] = [];
  for (const c of candles) {
    const t = alignTime(c.time, tf);
    const last = out[out.length - 1];
    if (last && last.time === t) {
      last.high = Math.max(last.high, c.high);
      last.low = Math.min(last.low, c.low);
      last.close = c.close;
      last.volume += c.volume;
    } else {
      out.push({ ...c, time: t });
    }
  }
  return out;
}

interface PricePoller {
  listeners: Set<(price: number) => void>;
  timer: ReturnType<typeof setInterval> | null;
}
const pollers = new Map<string, PricePoller>();

class TwelveDataAdapter implements MarketDataAdapter {
  readonly id = 'twelvedata' as const;
  readonly label = 'Twelve Data';
  constructor(private apiKey: string) {}

  private sym(s: SymbolInfo) {
    return s.providerSymbol ?? s.symbol;
  }

  async fetchHistory(sym: SymbolInfo, tf: Timeframe, limit = 1000, signal?: AbortSignal): Promise<Candle[]> {
    const [interval, nativeTf] = TD_INTERVAL[tf];
    const factor = TF_SECONDS[tf] / TF_SECONDS[nativeTf];
    const size = Math.min(5000, Math.ceil(limit * factor));
    const url = `${TD_REST}/time_series?symbol=${encodeURIComponent(this.sym(sym))}&interval=${interval}&outputsize=${size}&timezone=UTC&order=ASC&apikey=${encodeURIComponent(this.apiKey)}`;
    const res = await fetch(url, { signal });
    const json = (await res.json()) as {
      status: string;
      message?: string;
      values?: { datetime: string; open: string; high: string; low: string; close: string; volume?: string }[];
    };
    if (json.status !== 'ok' || !json.values) throw new Error(json.message || 'Twelve Data: respuesta inválida');
    const candles = json.values.map((v) => ({
      time: Math.floor(Date.parse(v.datetime.length <= 10 ? `${v.datetime}T00:00:00Z` : `${v.datetime.replace(' ', 'T')}Z`) / 1000),
      open: +v.open,
      high: +v.high,
      low: +v.low,
      close: +v.close,
      volume: v.volume ? +v.volume : 0,
    }));
    return (factor > 1 ? aggregateCandles(candles, tf) : candles).slice(-limit);
  }

  private subscribePrice(sym: SymbolInfo, fn: (price: number) => void): () => void {
    const key = this.sym(sym) + '|' + this.apiKey;
    let p = pollers.get(key);
    if (!p) {
      p = { listeners: new Set(), timer: null };
      pollers.set(key, p);
    }
    const poller = p;
    poller.listeners.add(fn);
    if (!poller.timer) {
      const poll = () =>
        fetch(`${TD_REST}/price?symbol=${encodeURIComponent(this.sym(sym))}&apikey=${encodeURIComponent(this.apiKey)}`)
          .then((r) => r.json())
          .then((d: { price?: string }) => {
            if (d.price) poller.listeners.forEach((l) => l(+d.price!));
          })
          .catch(() => {});
      poll();
      // El plan gratuito permite ~8 peticiones/minuto: sondeamos cada 15 s por símbolo
      poller.timer = setInterval(poll, 15000);
    }
    return () => {
      poller.listeners.delete(fn);
      if (poller.listeners.size === 0) {
        if (poller.timer) clearInterval(poller.timer);
        pollers.delete(key);
      }
    };
  }

  subscribeLive(sym: SymbolInfo, _tf: Timeframe, onUpdate: (u: LiveUpdate) => void): () => void {
    return this.subscribePrice(sym, (price) => onUpdate({ kind: 'tick', time: nowSec(), price, volume: 0 }));
  }

  subscribeTicker(sym: SymbolInfo, onTicker: (t: TickerData) => void): () => void {
    let prevClose: number | null = null;
    let alive = true;
    fetch(`${TD_REST}/quote?symbol=${encodeURIComponent(this.sym(sym))}&apikey=${encodeURIComponent(this.apiKey)}`)
      .then((r) => r.json())
      .then((d: { close?: string; previous_close?: string; percent_change?: string }) => {
        if (!alive || !d.close) return;
        prevClose = d.previous_close ? +d.previous_close : null;
        onTicker({ symbol: sym.symbol, price: +d.close, changePct: d.percent_change ? +d.percent_change : 0 });
      })
      .catch(() => {});
    const unsub = this.subscribePrice(sym, (price) => {
      onTicker({ symbol: sym.symbol, price, changePct: prevClose ? ((price - prevClose) / prevClose) * 100 : 0 });
    });
    return () => {
      alive = false;
      unsub();
    };
  }
}

// ─── Resolución de adaptadores ──────────────────────────────────────
const binance = new BinanceAdapter();
export const syntheticAdapter = new SyntheticAdapter();
const tdCache = new Map<string, TwelveDataAdapter>();

export function resolveAdapter(sym: SymbolInfo, twelveDataApiKey: string): MarketDataAdapter {
  if (sym.provider === 'binance') return binance;
  if (sym.provider === 'twelvedata' && twelveDataApiKey.trim()) {
    const k = twelveDataApiKey.trim();
    let a = tdCache.get(k);
    if (!a) {
      a = new TwelveDataAdapter(k);
      tdCache.set(k, a);
    }
    return a;
  }
  return syntheticAdapter;
}
