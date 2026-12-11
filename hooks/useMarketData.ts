'use client';
import { useEffect, useRef, useState } from 'react';
import { applyLiveUpdate, resolveAdapter, syntheticAdapter } from '@/services/marketData';
import type { LiveUpdate } from '@/services/marketData';
import type { Candle, SymbolInfo, Timeframe } from '@/types';

export interface MarketDataState {
  candles: Candle[];
  loading: boolean;
  error: string | null;
  source: string;
}

/**
 * Descarga el historial y mantiene la última vela viva.
 * Las actualizaciones se agrupan en un frame de animación para no
 * re-renderizar más de ~60 veces por segundo. Al desmontar o cambiar de
 * símbolo/temporalidad se cancela la petición y se cierra la suscripción.
 */
export function useMarketData(sym: SymbolInfo, tf: Timeframe, apiKey: string): MarketDataState {
  const [state, setState] = useState<MarketDataState>({ candles: [], loading: true, error: null, source: '' });
  const symKey = `${sym.symbol}|${sym.provider}|${sym.providerSymbol ?? ''}`;
  const symRef = useRef(sym);
  symRef.current = sym;

  useEffect(() => {
    const s = symRef.current;
    const controller = new AbortController();
    let unsub: (() => void) | null = null;
    let disposed = false;
    let candles: Candle[] = [];
    let raf = 0;
    const pending: LiveUpdate[] = [];

    const flush = () => {
      raf = 0;
      if (disposed) return;
      for (const u of pending) candles = applyLiveUpdate(candles, u, tf);
      pending.length = 0;
      setState((st) => ({ ...st, candles }));
    };

    setState({ candles: [], loading: true, error: null, source: '' });
    let adapter = resolveAdapter(s, apiKey);

    const start = async () => {
      let warning: string | null = null;
      try {
        candles = await adapter.fetchHistory(s, tf, 1000, controller.signal);
        if (candles.length === 0) throw new Error('Sin datos');
      } catch (e) {
        if (disposed || controller.signal.aborted) return;
        // Respaldo: generador sintético para que el gráfico nunca quede vacío
        warning = `${adapter.label}: ${(e as Error).message}. Usando datos sintéticos.`;
        adapter = syntheticAdapter;
        candles = await adapter.fetchHistory(s, tf, 1000);
      }
      if (disposed) return;
      setState({ candles, loading: false, error: warning, source: adapter.label });
      unsub = adapter.subscribeLive(s, tf, (u) => {
        pending.push(u);
        if (!raf) raf = requestAnimationFrame(flush);
      });
    };
    start();

    return () => {
      disposed = true;
      controller.abort();
      if (raf) cancelAnimationFrame(raf);
      unsub?.();
    };
  }, [symKey, tf, apiKey]);

  return state;
}
