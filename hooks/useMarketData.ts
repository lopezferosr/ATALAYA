'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { applyLiveUpdate, resolveAdapter, syntheticAdapter, FEED_LABEL } from '@/services/marketData';
import type { FeedConfig, FeedKind, LiveUpdate } from '@/services/marketData';
import type { Candle, SymbolInfo, Timeframe } from '@/types';
import { feedStatusStore } from './ephemeral';
import { friendlyError } from '@/utils/friendlyError';

export interface MarketDataState {
  candles: Candle[];
  loading: boolean;
  error: string | null;
  source: string;
  /** Vuelve a intentar la conexión con el proveedor real (tras un fallo) */
  retry: () => void;
}

/**
 * Descarga el historial y mantiene la última vela viva.
 * Las actualizaciones se agrupan por frame de animación. Al desmontar o cambiar
 * de símbolo/temporalidad se cancela la petición y se cierra la suscripción.
 * Publica el estado de la conexión en `feedStatusStore` (indicador de la barra superior).
 */
const RESYNC_MS = 90_000;

/** Historial nuevo + vela(s) en vivo más recientes que él. La vela que comparten combina ambas. */
export function spliceHistory(hist: Candle[], live: Candle[]): Candle[] {
  const hl = hist[hist.length - 1];
  const newer = live.filter((c) => c.time > hl.time);
  const same = live.find((c) => c.time === hl.time);
  const joint = same && newer.length === 0
    ? { ...hl, high: Math.max(hl.high, same.high), low: Math.min(hl.low, same.low), close: same.close }
    : hl;
  return [...hist.slice(0, -1), joint, ...newer];
}

export function useMarketData(sym: SymbolInfo, tf: Timeframe, cfg: FeedConfig, paneId: string): MarketDataState {
  const [state, setState] = useState<Omit<MarketDataState, 'retry'>>({ candles: [], loading: true, error: null, source: '' });
  // al cambiar, se repite la descarga (botón «Reintentar» o vuelta de la conexión)
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const symKey = `${sym.symbol}|${sym.provider}|${sym.providerSymbol ?? ''}|${sym.yahooSymbol ?? ''}`;
  const cfgKey = `${cfg.twelveDataApiKey}|${cfg.oandaToken ?? ''}|${cfg.oandaEnv ?? ''}|${cfg.marketPollMs}|${cfg.watchlistViaYahoo}|${cfg.goldSource ?? ''}`;
  const symRef = useRef(sym);
  symRef.current = sym;
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  useEffect(() => {
    const s = symRef.current;
    const controller = new AbortController();
    let unsub: (() => void) | null = null;
    let disposed = false;
    let candles: Candle[] = [];
    let raf = 0;
    const pending: LiveUpdate[] = [];
    let feed: FeedKind = 'synthetic';
    let warning: string | null = null;
    let fellBack = false;
    // si caímos al generador sintético, reintenta solo cuando vuelva la conexión
    const onOnline = () => { if (fellBack && !disposed) setAttempt((n) => n + 1); };
    window.addEventListener('online', onOnline);

    const publish = (patch: { feed?: FeedKind; marketOpen?: boolean; live?: boolean }) => {
      feedStatusStore.set((all) => {
        const prev = all[paneId];
        return {
          ...all,
          [paneId]: {
            symbol: s.symbol,
            feed: patch.feed ?? prev?.feed ?? feed,
            marketOpen: patch.marketOpen ?? prev?.marketOpen ?? true,
            lastUpdate: patch.live ? Date.now() : prev?.symbol === s.symbol ? prev.lastUpdate : 0,
            warning,
          },
        };
      });
    };

    const flush = () => {
      raf = 0;
      if (disposed) return;
      let ticked = false;
      for (const u of pending) {
        if (u.kind === 'status') {
          if (u.feed !== feed || u.warning) {
            feed = u.feed;
            if (u.warning) warning = u.warning;
            setState((st) => ({ ...st, source: FEED_LABEL[feed], error: warning }));
          }
          publish({ feed: u.feed, marketOpen: u.marketOpen });
        } else {
          ticked = true;
          candles = applyLiveUpdate(candles, u, tf);
        }
      }
      pending.length = 0;
      if (ticked) {
        publish({ live: true });
        setState((st) => ({ ...st, candles }));
      }
    };

    setState({ candles: [], loading: true, error: null, source: '' });
    feedStatusStore.set((all) => ({ ...all, [paneId]: { symbol: s.symbol, feed: 'synthetic', marketOpen: true, lastUpdate: 0, warning: null } }));
    let adapter = resolveAdapter(s, cfgRef.current);

    const start = async () => {
      try {
        const h = await adapter.fetchHistory(s, tf, 1000, controller.signal);
        candles = h.candles;
        feed = h.feed;
        warning = h.warning ?? null;
      } catch (e) {
        if (disposed || controller.signal.aborted) return;
        // Respaldo: generador sintético para que el gráfico nunca quede vacío
        // lo importante primero (en el móvil el aviso se corta): qué pasa y qué se ve; el motivo, al final
        warning = `Sin datos de ${adapter.label} · mostrando datos de ejemplo. ${friendlyError(e, '')}`.trim();
        fellBack = true;
        adapter = syntheticAdapter;
        const h = await adapter.fetchHistory(s, tf, 1000);
        candles = h.candles;
        feed = h.feed;
      }
      if (disposed) return;
      setState({ candles, loading: false, error: warning, source: FEED_LABEL[feed] });
      publish({ feed, live: true });
      unsub = adapter.subscribeLive(s, tf, (u) => {
        pending.push(u);
        if (!raf) raf = requestAnimationFrame(flush);
      });
      if (s.provider === 'market' && !fellBack) {
        resyncTimer = setInterval(resync, RESYNC_MS);
        document.addEventListener('visibilitychange', onVisible);
      }
    };

    /*
     * Oro, divisas e índices sin proveedor de pago: las velas formadas en vivo salen de un precio
     * consultado cada pocos segundos (mechas incompletas) y, con la app en segundo plano, faltan
     * velas. Cada poco se vuelve a pedir el historial (minuto a minuto, el mismo que al recargar,
     * con las velas ya guardadas mandando) y sustituye a lo formado en vivo, salvo la vela en curso.
     */
    let resyncTimer: ReturnType<typeof setInterval> | null = null;
    let resyncing = false;
    let lastResync = Date.now();
    const resync = async () => {
      if (disposed || resyncing || fellBack || feed === 'synthetic' || feed === 'binance' || document.visibilityState === 'hidden') return;
      resyncing = true;
      lastResync = Date.now();
      try {
        const h = await adapter.fetchHistory(s, tf, 1000, controller.signal);
        if (disposed || h.feed === 'synthetic' || h.candles.length === 0 || candles.length === 0) return;
        candles = spliceHistory(h.candles, candles);
        setState((st) => ({ ...st, candles }));
      } catch {
        /* se reintenta en el siguiente ciclo */
      } finally {
        resyncing = false;
      }
    };
    const onVisible = () => { if (document.visibilityState === 'visible' && Date.now() - lastResync > 20_000) resync(); };
    start();

    return () => {
      disposed = true;
      window.removeEventListener('online', onOnline);
      controller.abort();
      if (raf) cancelAnimationFrame(raf);
      unsub?.();
      if (resyncTimer) clearInterval(resyncTimer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [symKey, tf, cfgKey, paneId, attempt]);

  return { ...state, retry };
}
