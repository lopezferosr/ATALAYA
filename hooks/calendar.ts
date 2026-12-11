'use client';
import { useEffect } from 'react';
import { friendlyError } from '@/utils/friendlyError';
import type { EconomicEvent, EventImpact, SymbolInfo } from '@/types';
import { createStore } from '@/utils/store';
import { createPersistentStore } from '@/utils/persistentStore';

export interface CalendarPrefs {
  /** marcar las noticias en el gráfico */
  showOnChart: boolean;
  /** impacto mínimo que se muestra */
  minImpact: 'high' | 'medium' | 'low';
  /** en la agenda: sólo divisas del símbolo activo */
  onlyRelevant: boolean;
}

export const calendarPrefsStore = createPersistentStore<CalendarPrefs>('atalaya:calendar', {
  showOnChart: true,
  minImpact: 'high',
  onlyRelevant: true,
});

export const calendarStore = createStore<{ events: EconomicEvent[]; loading: boolean; error: string | null; fetchedAt: number }>({
  events: [], loading: false, error: null, fetchedAt: 0,
});

const REFRESH_MS = 30 * 60_000;
let started = false;

async function refresh() {
  calendarStore.set((s) => ({ ...s, loading: true }));
  try {
    const res = await fetch('/api/calendar', { cache: 'no-store' });
    const j = (await res.json()) as { events?: EconomicEvent[]; error?: string };
    if (!res.ok || !j.events) throw new Error(j.error ?? String(res.status));
    calendarStore.set({ events: j.events, loading: false, error: null, fetchedAt: Date.now() });
  } catch (e) {
    calendarStore.set((s) => ({ ...s, loading: false, error: friendlyError(e, 'El calendario no está disponible ahora mismo.') }));
  }
}

/** Arranca la descarga del calendario (una vez por app) y lo refresca cada 30 min */
export function useCalendarFeed() {
  useEffect(() => {
    if (started) return;
    started = true;
    void refresh();
    const t = setInterval(refresh, REFRESH_MS);
    return () => {
      clearInterval(t);
      started = false;
    };
  }, []);
}

export const reloadCalendar = refresh;

const RANK: Record<EventImpact, number> = { holiday: 0, low: 1, medium: 2, high: 3 };
export const passesImpact = (e: EconomicEvent, min: CalendarPrefs['minImpact']) => RANK[e.impact] >= RANK[min];

/** Divisas que mueven un símbolo: EURUSD → EUR, USD · XAUUSD → USD · BTCUSDT → USD · NAS100 → USD */
export function currenciesFor(sym: Pick<SymbolInfo, 'symbol' | 'category'>): string[] {
  const s = sym.symbol.toUpperCase();
  const norm = (c: string) => (c === 'USDT' || c === 'USDC' ? 'USD' : c);
  if (/^[A-Z]{6}$/.test(s)) {
    const out = [s.slice(0, 3), s.slice(3)].map(norm).filter((c) => c !== 'XAU' && c !== 'XAG');
    return [...new Set(out.length ? out : ['USD'])];
  }
  if (s.endsWith('USDT') || s.endsWith('USD')) return ['USD'];
  if (s.endsWith('EUR')) return ['EUR'];
  return ['USD'];
}

export const IMPACT_COLOR: Record<EventImpact, string> = { high: '#f7525f', medium: '#f59e0b', low: '#787b86', holiday: '#787b86' };
export const IMPACT_LABEL: Record<EventImpact, string> = { high: 'Alto', medium: 'Medio', low: 'Bajo', holiday: 'Festivo' };
