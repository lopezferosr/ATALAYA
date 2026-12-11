'use client';
import { useEffect, useRef } from 'react';
import { AreaSeries, HistogramSeries, LineSeries, createChart } from 'lightweight-charts';
import type { UTCTimestamp } from 'lightweight-charts';
import { settingsStore } from '@/hooks/stores';

/** Curva de capital de la estrategia frente a comprar y mantener */
type Pt = { time: number; value: number };

export default function EquityChart({ equity, buyHold, drawdown }: { equity: Pt[]; buyHold: Pt[]; drawdown?: Pt[] }) {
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
    if (drawdown && drawdown.length) {
      // drawdown en % en un panel inferior
      const dd = chart.addSeries(HistogramSeries, { color: 'rgba(247,82,95,0.55)', priceLineVisible: false, lastValueVisible: false, title: 'Drawdown %', priceFormat: { type: 'percent' } }, 1);
      dd.setData(drawdown.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
      chart.panes()[0]?.setStretchFactor(3);
      chart.panes()[1]?.setStretchFactor(1);
    }
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [equity, buyHold, drawdown]);
  return <div ref={ref} className={`${drawdown?.length ? 'h-72' : 'h-56'} w-full`} />;
}
