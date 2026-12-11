'use client';
import { useEffect, useRef } from 'react';
import type { ChartRefs } from '@/components/chart/chartRefs';
import { EventsPrimitive } from '@/components/chart/primitives/EventsPrimitive';
import type { SymbolInfo } from '@/types';
import { calendarPrefsStore, calendarStore, currenciesFor, passesImpact } from './calendar';

/** Marca en el gráfico las noticias que afectan a las divisas del símbolo */
export function useCalendarOverlay(refs: ChartRefs, sym: SymbolInfo, seriesVersion: number, dataKey: string) {
  const prim = useRef<EventsPrimitive | null>(null);
  if (!prim.current) prim.current = new EventsPrimitive();
  const { events } = calendarStore.use();
  const prefs = calendarPrefsStore.use();

  // adjuntar a la serie principal (se recrea al cambiar el tipo de gráfico)
  useEffect(() => {
    const series = refs.series;
    const p = prim.current!;
    if (!series) return;
    series.attachPrimitive(p);
    return () => {
      try { series.detachPrimitive(p); } catch { /* gráfico ya destruido */ }
    };
  }, [refs, seriesVersion]);

  useEffect(() => {
    prim.current!.setMapper(refs.mapper, refs.tfSec, refs.precision);
  }, [refs, dataKey]);

  useEffect(() => {
    const cur = currenciesFor(sym);
    prim.current!.setEvents(prefs.showOnChart ? events.filter((e) => cur.includes(e.currency) && passesImpact(e, prefs.minImpact)) : []);
  }, [events, prefs.showOnChart, prefs.minImpact, sym]);
}
