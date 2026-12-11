'use client';
import { useEffect, useMemo, useRef } from 'react';
import { alertsStore, crossed, fireAlert, CONDITION_LABEL } from '@/hooks/alerts';
import { lastPriceStore } from '@/hooks/ephemeral';
import { settingsStore } from '@/hooks/stores';
import { useSymbols, findSymbol } from '@/hooks/useSymbols';
import { useTickers } from '@/hooks/useTickers';
import { formatPrice } from '@/utils/format';
import type { PriceAlert, SymbolInfo } from '@/types';

/**
 * Vigila las alertas de precio de todos los símbolos (estén o no en un gráfico):
 * se suscribe a sus precios y detecta cruces entre el precio anterior y el actual.
 */
export default function AlertEngine() {
  const alerts = alertsStore.use();
  const settings = settingsStore.use();
  const symbols = useSymbols();
  const watched = useMemo(
    () => [...new Set(alerts.filter((a) => a.kind === 'price' && a.active).map((a) => a.symbol))].map((s) => findSymbol(symbols, s)),
    [alerts, symbols],
  );
  const tickers = useTickers(watched, settings);
  const prev = useRef(new Map<string, number>());
  const symbolsRef = useRef<SymbolInfo[]>(symbols);
  symbolsRef.current = symbols;

  const checkRef = useRef((symbol: string, price: number) => {
    const last = prev.current.get(symbol);
    prev.current.set(symbol, price);
    if (last === undefined || last === price) return;
    for (const a of alertsStore.get()) {
      if (a.kind !== 'price' || !a.active || a.symbol !== symbol) continue;
      if (crossed(a.condition, price, last, a.price, a.price)) {
        const prec = findSymbol(symbolsRef.current, symbol).precision;
        fireAlert(
          a as PriceAlert,
          `${symbol} ${CONDITION_LABEL[a.condition]} ${formatPrice(a.price, prec)} (precio ${formatPrice(price, prec)})${a.note ? ` · ${a.note}` : ''}`,
        );
      }
    }
  });

  // precios de la suscripción propia (símbolos con alertas)
  useEffect(() => {
    for (const t of Object.values(tickers)) checkRef.current(t.symbol, t.price);
  }, [tickers]);

  // precios de los gráficos (más frecuentes)
  useEffect(
    () =>
      lastPriceStore.subscribe(() => {
        const prices = lastPriceStore.get();
        for (const s of Object.keys(prices)) checkRef.current(s, prices[s]);
      }),
    [],
  );

  return null;
}
