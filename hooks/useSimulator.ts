'use client';
import { useEffect } from 'react';
import { simulatorStore } from './stores';
import { lastPriceStore } from './ephemeral';
import type { SimTrade } from '@/types';
import { journalFromTrade } from './journal';

export function tradePnl(t: SimTrade, price: number): number {
  return (t.side === 'long' ? price - t.entry : t.entry - price) * t.size;
}

export function closeTrade(id: string, exitPrice: number) {
  const wasOpen = simulatorStore.get().trades.some((t) => t.id === id && t.status === 'open');
  simulatorStore.set((s) => ({
    ...s,
    trades: s.trades.map((t) =>
      t.id === id && t.status === 'open'
        ? { ...t, status: 'closed', exitPrice, closedAt: Date.now(), pnl: tradePnl(t, exitPrice) }
        : t,
    ),
  }));
  // cada operación cerrada pasa al diario con captura del gráfico
  const closed = simulatorStore.get().trades.find((t) => t.id === id);
  if (wasOpen && closed) journalFromTrade(closed);
}

/** Cierra automáticamente las operaciones simuladas al tocar SL o TP */
export function useSimulatorAutoClose() {
  useEffect(() => {
    return lastPriceStore.subscribe(() => {
      const prices = lastPriceStore.get();
      for (const t of simulatorStore.get().trades) {
        if (t.status !== 'open') continue;
        const p = prices[t.symbol];
        if (p === undefined) continue;
        const hitStop = t.side === 'long' ? p <= t.stop : p >= t.stop;
        const hitTarget = t.side === 'long' ? p >= t.target : p <= t.target;
        if (hitStop) closeTrade(t.id, t.stop);
        else if (hitTarget) closeTrade(t.id, t.target);
      }
    });
  }, []);
}
