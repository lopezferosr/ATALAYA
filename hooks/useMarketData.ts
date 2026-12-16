'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { applyLiveUpdate, resolveAdapter, syntheticAdapter, FEED_LABEL } from '@/services/marketData';
import type { FeedConfig, FeedKind, LiveUpdate } from '@/services/marketData';
import type { Candle, SymbolInfo, Timeframe } from '@/types';
import { feedStatusStore } from './ephemeral';
import { keepClosed } from '@/services/candleVault';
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
export function useMarketData(sym: SymbolInfo, tf: Timeframe, cfg: FeedConfig, paneId: string): MarketDataState {
  const [state, setState] = useState<Omit<MarketDataState, 'retry'>>({ candles: [], loading: true, error: null, source: '' });
  // al cambiar, se repite la descarga (botón «Reintentar» o vuelta de la conexión)
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const symKey = `${sym.symbol}|${sym.provider}|${sym.providerSymbol ?? ''}|${sym.yahooSymbol ?? ''}`;
  const cfgKey = `${cfg.twelveDataApiKey}|${cfg.oandaToken ?? ''}|${cfg.oandaEnv ?? ''}|${cfg.marketPollMs}|${cfg.watchlistViaYahoo}`;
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
      const before = candles.length;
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
      // velas que acaban de cerrar en vivo (oro, divisas…): se guardan tal como se han visto
      if (candles.length > before && before > 0 && s.provider === 'market' && feed !== 'synthetic') {
        for (let k = before - 1; k < candles.length - 1; k++) keepClosed(s.symbol, tf, candles[k]);
      }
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
    };
    start();

    return () => {
      disposed = true;
      window.removeEventListener('online', onOnline);
      controller.abort();
      if (raf) cancelAnimationFrame(raf);
      unsub?.();
    };
  }, [symKey, tf, cfgKey, paneId, attempt]);

  return { ...state, retry };
}
