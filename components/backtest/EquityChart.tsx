'use client';
import { useEffect, useRef } from 'react';
import { AreaSeries, LineSeries, createChart } from 'lightweight-charts';
import type { UTCTimestamp } from 'lightweight-charts';
import { settingsStore } from '@/hooks/stores';

/** Curva de capital de la estrategia frente a comprar y mantener */
export default function EquityChart({ equity, buyHold }: { equity: { time: number; value: number }[]; buyHold: { time: number; value: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const s = settingsStore.get();
    const chart = createChart(el, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: s.textColor, fontSize: 11, attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: s.horzGridColor } },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true },
      crosshair: { horzLine: { labelBackgroundColor: '#3b82f6' }, vertLine: { labelBackgroundColor: '#3b82f6' } },
      handleScroll: false,
      handleScale: false,
    });
    const up = equity.length > 0 && equity[equity.length - 1].value >= equity[0].value;
    const col = up ? '#22ab94' : '#f7525f';
    const eq = chart.addSeries(AreaSeries, {
      lineColor: col, topColor: up ? 'rgba(34,171,148,0.28)' : 'rgba(247,82,95,0.28)', bottomColor: 'rgba(0,0,0,0)',
      lineWidth: 2, priceLineVisible: false, title: 'Estrategia',
    });
    const bh = chart.addSeries(LineSeries, { color: '#787b86', lineWidth: 1, lineStyle: 2, priceLineVisible: false, title: 'Comprar y mantener' });
    eq.setData(equity.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    bh.setData(buyHold.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [equity, buyHold]);
  return <div ref={ref} className="h-56 w-full" />;
}
