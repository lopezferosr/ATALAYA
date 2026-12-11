'use client';
import { useEffect, useRef, useState } from 'react';
import { createChart } from 'lightweight-charts';
import type { IPriceLine, UTCTimestamp } from 'lightweight-charts';
import { Loader2 } from 'lucide-react';
import type { Drawing, SymbolInfo, Timeframe } from '@/types';
import { settingsStore } from '@/hooks/stores';
import { useMarketData } from '@/hooks/useMarketData';
import { buildChartOptions } from '@/utils/chartOptions';
import { guessPrecision } from '@/utils/format';
import { tfEnd, tfSeconds } from '@/utils/timeframes';
import { createRefs, addMainSeries, mainSeriesOptions, toSeriesItem } from '@/components/chart/chartRefs';
import { TimeMapper } from '@/components/chart/primitives/timeMapper';
import type { LiveCursor, LiveTrade } from '@/services/live';

interface Props {
  sym: SymbolInfo;
  timeframe: Timeframe;
  drawings: Drawing[];
  trades: LiveTrade[];
  cursor: LiveCursor | null;
}

/** Gráfico de sólo lectura que sigue al que emite: su símbolo, temporalidad, dibujos, operaciones y cursor */
export default function LiveChart({ sym, timeframe, drawings, trades, cursor }: Props) {
  const settings = settingsStore.use();
  const { candles, loading } = useMarketData(sym, timeframe, settings, 'live-view');
  const containerRef = useRef<HTMLDivElement>(null);
  const refs = useRef(createRefs()).current;
  const [version, setVersion] = useState(0);
  const tfSec = tfSeconds(timeframe);
  const last = candles[candles.length - 1];
  const precision = sym.provider === 'binance' && last ? Math.max(sym.precision, guessPrecision(last.close)) : sym.precision;
  const userHover = useRef(false);

  // el gráfico se recrea al cambiar el tipo de gráfico (velas, línea…)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const s = settingsStore.get();
    const chart = createChart(el, buildChartOptions(s));
    const series = addMainSeries(chart, s.chartType, s);
    series.attachPrimitive(refs.drawings);
    series.attachPrimitive(refs.countdown);
    refs.chart = chart;
    refs.series = series;
    setVersion((v) => v + 1);
    return () => {
      try {
        series.detachPrimitive(refs.drawings);
        series.detachPrimitive(refs.countdown);
      } catch { /* ya desacopladas */ }
      chart.remove();
      refs.chart = null;
      refs.series = null;
    };
  }, [settings.chartType, refs]);

  useEffect(() => {
    refs.chart?.applyOptions(buildChartOptions(settings));
    refs.series?.applyOptions(mainSeriesOptions(settings.chartType, settings));
  }, [settings, refs, version]);

  // ── datos ──
  const fitKey = useRef('');
  const lastData = useRef({ first: 0, len: 0, lastTime: 0, version: -1 });
  useEffect(() => {
    const series = refs.series;
    if (!series) return;
    const type = settingsStore.get().chartType;
    refs.candles = candles;
    refs.tfSec = tfSec;
    refs.precision = precision;
    refs.mapper = new TimeMapper(candles, tfSec);
    [refs.drawings, refs.countdown].forEach((p) => p.setMapper(refs.mapper, tfSec, precision));
    const n = candles.length;
    const ld = lastData.current;
    if (n === 0) {
      series.setData([]);
      lastData.current = { first: 0, len: 0, lastTime: 0, version };
      return;
    }
    const l = candles[n - 1];
    const canUpdate = ld.version === version && ld.len > 0 && ld.first === candles[0].time && (n === ld.len || n === ld.len + 1) && l.time >= ld.lastTime;
    if (canUpdate) series.update(toSeriesItem(l, type));
    else series.setData(candles.map((c) => toSeriesItem(c, type)));
    lastData.current = { first: candles[0].time, len: n, lastTime: l.time, version };
    refs.countdown.setInfo(l.close, l.time, tfEnd(l.time, timeframe) - l.time, settingsStore.get().showCountdown, settingsStore.get().upColor);
    const key = `${sym.symbol}|${timeframe}|${version}`;
    if (fitKey.current !== key) {
      fitKey.current = key;
      series.applyOptions({ priceFormat: { type: 'price', precision, minMove: 1 / 10 ** precision } });
      refs.chart?.priceScale('right').applyOptions({ autoScale: true });
      refs.chart?.timeScale().setVisibleLogicalRange({ from: n - 120, to: n + 8 });
    }
  }, [candles, version, refs, tfSec, precision, sym.symbol, timeframe]);

  // ── dibujos del que emite ──
  useEffect(() => {
    refs.drawings.setDrawings(drawings, null, null, false);
  }, [drawings, refs, version]);

  // ── operaciones abiertas: entrada, SL y TP ──
  const lines = useRef<IPriceLine[]>([]);
  useEffect(() => {
    const series = refs.series;
    if (!series) return;
    lines.current.forEach((l) => {
      try {
        series.removePriceLine(l);
      } catch { /* serie recreada */ }
    });
    lines.current = [];
    for (const t of trades) {
      if (t.status !== 'open' || t.symbol !== sym.symbol) continue;
      const side = t.side === 'long' ? 'Largo' : 'Corto';
      lines.current.push(
        series.createPriceLine({ price: t.entry, color: '#3b82f6', lineWidth: 1, lineStyle: 0, axisLabelVisible: true, title: side }),
        series.createPriceLine({ price: t.stop, color: '#f23645', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'SL' }),
        series.createPriceLine({ price: t.target, color: '#22ab94', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'TP' }),
      );
    }
  }, [trades, sym.symbol, refs, version]);

  // ── cursor del que emite (si el espectador no está usando el suyo) ──
  useEffect(() => {
    const chart = refs.chart;
    const series = refs.series;
    if (!chart || !series || userHover.current) return;
    const c = refs.candles;
    if (!cursor || !c.length || cursor.t < c[0].time) {
      chart.clearCrosshairPosition();
      return;
    }
    let lo = 0;
    let hi = c.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (c[mid].time <= cursor.t) lo = mid;
      else hi = mid - 1;
    }
    chart.setCrosshairPosition(cursor.p, c[lo].time as UTCTimestamp, series);
  }, [cursor, refs, version]);

  return (
    <div
      className="relative h-full w-full min-h-0 overflow-hidden"
      onPointerEnter={(e) => e.pointerType === 'mouse' && (userHover.current = true)}
      onPointerLeave={() => (userHover.current = false)}
      onTouchStart={() => (userHover.current = true)}
      onTouchEnd={() => setTimeout(() => (userHover.current = false), 1500)}
    >
      <div ref={containerRef} className="chart-surface absolute inset-0" />
      {loading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      )}
    </div>
  );
}
