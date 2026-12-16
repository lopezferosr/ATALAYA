'use client';
import { useEffect, useState } from 'react';
import { resolveAdapter } from '@/services/marketData';
import type { SymbolInfo, TickerData } from '@/types';
import type { FeedConfig } from '@/services/marketData';

/** Suscripción a precios y cambio 24h de una lista de símbolos */
export function useTickers(symbols: SymbolInfo[], cfg: FeedConfig): Record<string, TickerData> {
  const [data, setData] = useState<Record<string, TickerData>>({});
  const key = symbols.map((s) => `${s.symbol}:${s.provider}`).join(',');
  const cfgKey = `${cfg.twelveDataApiKey}|${cfg.oandaToken ?? ''}|${cfg.oandaEnv ?? ''}|${cfg.capitalKey ?? ''}|${cfg.capitalLogin ?? ''}|${cfg.capitalPassword ?? ''}|${cfg.capitalEnv ?? ''}|${cfg.marketPollMs}|${cfg.watchlistViaYahoo}`;

  useEffect(() => {
    let raf = 0;
    const buffer: Record<string, TickerData> = {};
    const flush = () => {
      raf = 0;
      setData((d) => ({ ...d, ...buffer }));
    };
    const unsubs = symbols.map((s) =>
      resolveAdapter(s, cfg).subscribeTicker(s, (t) => {
        buffer[t.symbol] = t;
        if (!raf) raf = requestAnimationFrame(flush);
      }),
    );
    return () => {
      if (raf) cancelAnimationFrame(raf);
      unsubs.forEach((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cfgKey]);

  return data;
}
