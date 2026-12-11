'use client';
/**
 * Directos de Atalaya.
 *
 * Cómo viaja cada cosa (todo con el plan gratuito de Supabase, sin servidores de vídeo):
 *  - Estado del gráfico del que emite (símbolo, temporalidad, dibujos) → fila `live_rooms.state`.
 *    Sólo el dueño puede escribirla (RLS) y los espectadores la reciben al momento por Realtime.
 *  - Operaciones → tabla `live_trades`. Sólo el dueño escribe y una operación cerrada ya no se puede tocar.
 *  - Chat → tabla `live_messages` (nombre, hora y límite de velocidad los pone el servidor).
 *  - Reacciones, cursor y número de espectadores → Realtime Broadcast/Presence (no tocan la base de datos).
 *  - Voz o cámara: el que emite pega el enlace de su directo de YouTube/Twitch/Kick y se incrusta.
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { IChartApi, MouseEventParams, Time } from 'lightweight-charts';
import { supabase } from '@/lib/supabase';
import { createStore } from '@/utils/store';
import { customSymbolsStore, drawingsStore, layoutStore, simulatorStore } from '@/hooks/stores';
import { lastPriceStore } from '@/hooks/ephemeral';
import { DEFAULT_SYMBOLS } from '@/utils/defaults';
import { normalizeSymbol } from '@/config/symbols';
import { getChart } from '@/utils/chartRegistry';
import type { Drawing, SimTrade, SymbolInfo, Timeframe } from '@/types';

// ─── Tipos compartidos ─────────────────────────────────────────────
export interface LiveState {
  symbol: string;
  timeframe: Timeframe;
  /** ficha del símbolo: así el espectador puede abrir también símbolos personalizados */
  sym: SymbolInfo;
  drawings: Drawing[];
}

export interface LiveRoom {
  id: string;
  title: string;
  embed_url: string | null;
  is_live: boolean;
  started_at: string | null;
  heartbeat_at: string | null;
  viewers: number;
  state: Partial<LiveState>;
  updated_at: string;
}

export interface LiveTrade {
  room_id: string;
  id: string;
  symbol: string;
  side: 'long' | 'short';
  entry: number;
  stop: number;
  target: number;
  exit_price: number | null;
  r: number | null;
  status: 'open' | 'closed';
  opened_at: string;
  closed_at: string | null;
}

export interface LiveMessage {
  id: number;
  room_id: string;
  user_id: string;
  name: string;
  body: string;
  deleted: boolean;
  created_at: string;
}

export interface LiveCursor {
  t: number;
  p: number;
}

/** Sin latido en este tiempo, la sala deja de salir como «en directo» */
export const LIVE_FRESH_MS = 90_000;
const HEARTBEAT_MS = 20_000;

export const isOnAir = (r: Pick<LiveRoom, 'is_live' | 'heartbeat_at'> | null | undefined) =>
  !!r && r.is_live && !!r.heartbeat_at && Date.now() - Date.parse(r.heartbeat_at) < LIVE_FRESH_MS;

/** Relación beneficio/riesgo prevista */
export const plannedRR = (t: { entry: number; stop: number; target: number }) => {
  const risk = Math.abs(t.entry - t.stop);
  return risk > 0 ? Math.abs(t.target - t.entry) / risk : 0;
};

/** Resultado en múltiplos del riesgo inicial */
export function rMultiple(side: 'long' | 'short', entry: number, stop: number, exit: number): number {
  const risk = Math.abs(entry - stop);
  if (!(risk > 0)) return 0;
  return ((side === 'long' ? exit - entry : entry - exit) / risk);
}

export const REACTIONS = ['🔥', '🚀', '👏', '😱', '💰'] as const;

// ─── Reacciones (bus local para la capa animada) ────────────────────
type ReactionFn = (emoji: string) => void;
const reactionListeners = new Set<ReactionFn>();
export const reactionBus = {
  emit: (e: string) => reactionListeners.forEach((l) => l(e)),
  on: (fn: ReactionFn) => {
    reactionListeners.add(fn);
    return () => {
      reactionListeners.delete(fn);
    };
  },
};
export const cleanReaction = (e: unknown): string | null => (typeof e === 'string' && (REACTIONS as readonly string[]).includes(e) ? e : null);

/** Mensajes de error de Supabase en castellano */
export function liveError(msg: string | undefined | null): string {
  const m = msg ?? '';
  if (/demasiado rápido|vacío|cerrada|salida/i.test(m)) return m.replace(/^.*?:\s*/, '');
  if (/row-level security|violates row/i.test(m)) return 'No tienes permiso para hacer esto (¿te han bloqueado en la sala?).';
  if (/duplicate key.*name/i.test(m)) return 'Ese nombre ya lo usa otra persona.';
  if (/live_profiles_name_check|check constraint.*name/i.test(m)) return 'El nombre debe tener entre 2 y 24 letras o números.';
  if (/does not exist|could not find the table/i.test(m)) return 'Faltan las tablas de directos en Supabase (supabase/migrations/0002_live.sql).';
  if (/failed to fetch|network|abort|timed? ?out|load failed/i.test(m)) return 'No hay conexión con el servidor. Comprueba tu internet y pulsa actualizar.';
  return m || 'Algo ha fallado.';
}

// ─── Emisión (el que hace el directo) ───────────────────────────────
export interface HostPrefs {
  title: string;
  embedUrl: string;
  shareCursor: boolean;
  /** estaba emitiendo: al recargar la página se retoma */
  live: boolean;
}
const PREFS_KEY = 'atalaya-live'; // fuera de «atalaya:» → no se sube a la nube ni entra en copias

function readPrefs(): HostPrefs {
  const d: HostPrefs = { title: '', embedUrl: '', shareCursor: true, live: false };
  if (typeof window === 'undefined') return d;
  try {
    return { ...d, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return d;
  }
}

export interface HostState {
  status: 'off' | 'starting' | 'live';
  error: string | null;
  roomId: string | null;
  viewers: number;
  startedAt: number | null;
  prefs: HostPrefs;
}
export const liveHostStore = createStore<HostState>({ status: 'off', error: null, roomId: null, viewers: 0, startedAt: null, prefs: readPrefs() });
const patchHost = (p: Partial<HostState>) => liveHostStore.set((s) => ({ ...s, ...p }));

export function setHostPrefs(p: Partial<HostPrefs>) {
  const prefs = { ...liveHostStore.get().prefs, ...p };
  patchHost({ prefs });
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch { /* cuota */ }
}

function allSymbols(): SymbolInfo[] {
  const map = new Map<string, SymbolInfo>();
  [...DEFAULT_SYMBOLS, ...customSymbolsStore.get()].forEach((s) => map.set(s.symbol, normalizeSymbol(s)));
  return [...map.values()];
}

export function buildHostState(): LiveState {
  const layout = layoutStore.get();
  const pane = layout.panes[layout.activePane] ?? layout.panes[0];
  const sym = allSymbols().find((s) => s.symbol === pane.symbol) ?? { symbol: pane.symbol, name: pane.symbol, provider: 'synthetic', category: 'custom', precision: 2 };
  let drawings = drawingsStore.get()[pane.symbol] ?? [];
  // límite de tamaño: los trazos a mano alzada son lo que más pesa
  if (JSON.stringify(drawings).length > 150_000) drawings = drawings.filter((d) => d.type !== 'brush');
  if (JSON.stringify(drawings).length > 150_000) drawings = drawings.slice(-150);
  return { symbol: pane.symbol, timeframe: pane.timeframe, sym, drawings };
}

let session: {
  uid: string;
  channel: RealtimeChannel;
  unsubs: (() => void)[];
  timers: ReturnType<typeof setInterval>[];
  stateTimer: ReturnType<typeof setTimeout> | null;
  lastStateJson: string;
  known: Map<string, { stop: number; target: number; status: 'open' | 'closed'; initialStop: number }>;
} | null = null;

async function currentUserId(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Empieza (o retoma) el directo con el título y el vídeo de las preferencias */
export async function goLive(): Promise<void> {
  const sb = supabase();
  if (!sb || session || liveHostStore.get().status === 'starting') return;
  patchHost({ status: 'starting', error: null });
  const uid = await currentUserId();
  if (!uid) {
    patchHost({ status: 'off', error: 'Entra en tu cuenta para emitir en directo.' });
    return;
  }
  const prefs = liveHostStore.get().prefs;
  const state = buildHostState();
  const { error } = await sb.from('live_rooms').upsert({
    id: uid,
    title: prefs.title.trim().slice(0, 80) || 'Directo',
    embed_url: prefs.embedUrl.trim().slice(0, 300) || null,
    is_live: true,
    viewers: 0,
    state,
  });
  if (error) {
    patchHost({ status: 'off', error: liveError(error.message) });
    return;
  }

  const channel = sb.channel(`live:${uid}`, { config: { presence: { key: 'host' }, broadcast: { self: false } } });
  session = { uid, channel, unsubs: [], timers: [], stateTimer: null, lastStateJson: JSON.stringify(state), known: new Map() };
  const s = session;

  channel
    .on('presence', { event: 'sync' }, () => {
      const st = channel.presenceState<{ role?: string }>();
      const viewers = Object.values(st).filter((metas) => metas.some((m) => m.role === 'viewer')).length;
      patchHost({ viewers });
    })
    .on('broadcast', { event: 'reaction' }, ({ payload }) => {
      const e = cleanReaction((payload as { e?: unknown })?.e);
      if (e) reactionBus.emit(e);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') void channel.track({ role: 'host' });
    });

  await syncTradesOnStart(s);
  s.unsubs.push(simulatorStore.subscribe(() => void diffTrades(s)));
  const onChange = () => scheduleState(s);
  s.unsubs.push(layoutStore.subscribe(onChange), drawingsStore.subscribe(onChange), customSymbolsStore.subscribe(onChange));
  s.timers.push(setInterval(() => void heartbeat(s), HEARTBEAT_MS));
  s.unsubs.push(startCursor(s));
  const onVisible = () => document.visibilityState === 'visible' && void heartbeat(s);
  document.addEventListener('visibilitychange', onVisible);
  s.unsubs.push(() => document.removeEventListener('visibilitychange', onVisible));

  setHostPrefs({ live: true });
  patchHost({ status: 'live', roomId: uid, startedAt: Date.now(), error: null });
}

/** Termina el directo. La sala y su historial de operaciones se quedan. */
export async function endLive(): Promise<void> {
  const s = session;
  session = null;
  setHostPrefs({ live: false });
  patchHost({ status: 'off', viewers: 0, startedAt: null });
  if (!s) return;
  s.unsubs.forEach((u) => u());
  s.timers.forEach((t) => clearInterval(t));
  if (s.stateTimer) clearTimeout(s.stateTimer);
  const sb = supabase();
  if (!sb) return;
  await diffTrades(s).catch(() => undefined);
  await sb.from('live_rooms').update({ is_live: false, viewers: 0, state: buildHostState() }).eq('id', s.uid);
  void s.channel.untrack();
  void sb.removeChannel(s.channel);
}

/** Cambia título o vídeo con el directo en marcha */
export async function updateLiveRoom(p: { title?: string; embedUrl?: string }) {
  setHostPrefs({
    ...(p.title !== undefined ? { title: p.title } : {}),
    ...(p.embedUrl !== undefined ? { embedUrl: p.embedUrl } : {}),
  });
  const s = session;
  const sb = supabase();
  if (!s || !sb) return;
  const prefs = liveHostStore.get().prefs;
  const { error } = await sb
    .from('live_rooms')
    .update({ title: prefs.title.trim().slice(0, 80) || 'Directo', embed_url: prefs.embedUrl.trim().slice(0, 300) || null, is_live: true })
    .eq('id', s.uid);
  patchHost({ error: error ? liveError(error.message) : null });
}

/** Al abrir la app: si estaba emitiendo (p. ej. recargó la página), sigue */
export function resumeLiveIfNeeded() {
  if (liveHostStore.get().prefs.live && !session) void goLive();
}

function scheduleState(s: NonNullable<typeof session>) {
  if (s.stateTimer) return;
  // como mucho una escritura cada 700 ms: los cambios seguidos (arrastrar un dibujo) se agrupan
  s.stateTimer = setTimeout(() => {
    s.stateTimer = null;
    if (session !== s) return;
    const state = buildHostState();
    const json = JSON.stringify(state);
    if (json === s.lastStateJson) return;
    s.lastStateJson = json;
    void supabase()?.from('live_rooms').update({ state, is_live: true }).eq('id', s.uid).then(({ error }) => {
      if (error) patchHost({ error: liveError(error.message) });
    });
  }, 700);
}

async function heartbeat(s: NonNullable<typeof session>) {
  if (session !== s) return;
  const { error } = (await supabase()?.from('live_rooms').update({ is_live: true, viewers: liveHostStore.get().viewers }).eq('id', s.uid)) ?? {};
  patchHost({ error: error ? liveError(error.message) : null });
}

// ─── Operaciones ────────────────────────────────────────────────────
const tradeRow = (uid: string, t: SimTrade) => ({
  room_id: uid, id: t.id, symbol: t.symbol, side: t.side, entry: t.entry, stop: t.stop, target: t.target,
});

async function syncTradesOnStart(s: NonNullable<typeof session>) {
  const sb = supabase();
  if (!sb) return;
  const { data } = await sb.from('live_trades').select('id,stop,target,status').eq('room_id', s.uid).eq('status', 'open');
  for (const r of (data ?? []) as Pick<LiveTrade, 'id' | 'stop' | 'target' | 'status'>[]) {
    s.known.set(r.id, { stop: r.stop, target: r.target, status: 'open', initialStop: r.stop });
  }
  // operaciones que quedaron abiertas en la sala pero ya no lo están en el simulador
  const trades = simulatorStore.get().trades;
  for (const [id, k] of s.known) {
    const t = trades.find((x) => x.id === id);
    if (t?.status === 'open') continue;
    const exit = t?.exitPrice ?? lastPriceStore.get()[t?.symbol ?? ''] ?? null;
    if (t && exit != null) {
      await sb.from('live_trades').update({ status: 'closed', exit_price: exit, r: rMultiple(t.side, t.entry, k.initialStop, exit) }).eq('room_id', s.uid).eq('id', id);
      k.status = 'closed';
    }
  }
  await diffTrades(s);
}

async function diffTrades(s: NonNullable<typeof session>) {
  const sb = supabase();
  if (!sb || session !== s) return;
  for (const t of simulatorStore.get().trades) {
    const k = s.known.get(t.id);
    if (t.status === 'open' && !k) {
      s.known.set(t.id, { stop: t.stop, target: t.target, status: 'open', initialStop: t.stop });
      const { error } = await sb.from('live_trades').upsert(tradeRow(s.uid, t), { onConflict: 'room_id,id', ignoreDuplicates: true });
      if (error) patchHost({ error: liveError(error.message) });
    } else if (t.status === 'open' && k && k.status === 'open' && (k.stop !== t.stop || k.target !== t.target)) {
      k.stop = t.stop;
      k.target = t.target;
      await sb.from('live_trades').update({ stop: t.stop, target: t.target }).eq('room_id', s.uid).eq('id', t.id);
    } else if (t.status === 'closed' && k?.status === 'open' && t.exitPrice != null) {
      k.status = 'closed';
      const { error } = await sb
        .from('live_trades')
        .update({ status: 'closed', exit_price: t.exitPrice, r: rMultiple(t.side, t.entry, k.initialStop, t.exitPrice) })
        .eq('room_id', s.uid)
        .eq('id', t.id);
      if (error) patchHost({ error: liveError(error.message) });
    }
  }
}

// ─── Cursor ─────────────────────────────────────────────────────────
function startCursor(s: NonNullable<typeof session>): () => void {
  let chart: IChartApi | null = null;
  let last = 0;
  let pendingNull: ReturnType<typeof setTimeout> | null = null;
  const onMove = (param: MouseEventParams<Time>) => {
    if (!liveHostStore.get().prefs.shareCursor || session !== s) return;
    const pane = layoutStore.get().panes[layoutStore.get().activePane];
    const entry = pane && getChart(pane.id);
    if (!entry || !param.point || param.time === undefined) {
      if (!pendingNull) pendingNull = setTimeout(() => {
        pendingNull = null;
        void s.channel.send({ type: 'broadcast', event: 'cursor', payload: null });
      }, 300);
      return;
    }
    if (pendingNull) {
      clearTimeout(pendingNull);
      pendingNull = null;
    }
    const now = Date.now();
    if (now - last < 90) return; // ~11 por segundo
    last = now;
    const series = entry.chart.panes()[0]?.getSeries()[0];
    const price = series?.coordinateToPrice(param.point.y);
    if (price == null) return;
    void s.channel.send({ type: 'broadcast', event: 'cursor', payload: { t: param.time as number, p: price } satisfies LiveCursor });
  };
  const attach = () => {
    const pane = layoutStore.get().panes[layoutStore.get().activePane];
    const next = pane ? getChart(pane.id)?.chart ?? null : null;
    if (next === chart) return;
    try {
      chart?.unsubscribeCrosshairMove(onMove);
    } catch { /* gráfico destruido */ }
    chart = next;
    chart?.subscribeCrosshairMove(onMove);
  };
  attach();
  // el gráfico activo puede cambiar o recrearse
  const timer = setInterval(attach, 2000);
  const unsub = layoutStore.subscribe(() => setTimeout(attach, 0));
  return () => {
    clearInterval(timer);
    unsub();
    if (pendingNull) clearTimeout(pendingNull);
    try {
      chart?.unsubscribeCrosshairMove(onMove);
    } catch { /* nada */ }
  };
}
